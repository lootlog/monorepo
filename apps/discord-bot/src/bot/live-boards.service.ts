import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  escapeMarkdown,
  type Client,
  type MessageActionRowComponentBuilder,
} from "discord.js";
import { Clock, Effect } from "effect";
import { getTimerSortTimeLeft, getTimerTimeLeft } from "@lootlog/domain/timers";
import { BotConfig } from "#src/config/bot-config";
import { COMMAND_TEXT } from "#src/commands/command-messages";
import { LootlogClient } from "#src/commands/lootlog-client";
import {
  discordTime,
  lootlogEmbed,
  openInLootlog,
} from "#src/commands/slash-command";

export type LiveBoardKind = "timers" | "reservations" | "event";

export interface LiveBoardRecord {
  readonly guildId: string;
  readonly channelId: string;
  readonly messageId: string;
  readonly kind: LiveBoardKind;
  readonly world?: string | undefined;
  readonly ownerDiscordId: string;
  readonly updatedAtMs: number;
}

export const LIVE_BOARD_REFRESH_PREFIX = "ll:lb:ref";

const MIN_EDIT_INTERVAL_MS = 20_000;

export const makeLiveBoards = (client: Client) => {
  const boards = new Map<string, LiveBoardRecord>();
  const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const boardKey = (channelId: string, kind: LiveBoardKind) =>
    `${channelId}:${kind}`;

  const renderBoard = (
    record: LiveBoardRecord,
  ): Effect.Effect<
    {
      readonly embeds: ReadonlyArray<ReturnType<typeof lootlogEmbed>>;
      readonly components: ReadonlyArray<
        ActionRowBuilder<MessageActionRowComponentBuilder>
      >;
    },
    unknown,
    LootlogClient | BotConfig
  > =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const lootlog = yield* LootlogClient;

      const session = yield* lootlog.member(
        record.guildId,
        record.ownerDiscordId,
      );

      const now = yield* Clock.currentTimeMillis;

      const refreshRow =
        new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(
              `${LIVE_BOARD_REFRESH_PREFIX}:${record.kind}:${record.world ?? ""}`,
            )
            .setLabel(`🔄 ${COMMAND_TEXT.buttons.refresh}`)
            .setStyle(ButtonStyle.Secondary),
        );

      if (record.kind === "timers") {
        const timers = (yield* session.api.listGuildTimers(record.world))
          .filter(
            (timer) =>
              !timer.deletedAt && new Date(timer.maxSpawnTime).getTime() > now,
          )
          .sort(
            (left, right) =>
              getTimerSortTimeLeft(getTimerTimeLeft(left, now)) -
              getTimerSortTimeLeft(getTimerTimeLeft(right, now)),
          )
          .slice(0, 20);

        const lines = timers.map((timer) => {
          const minMs = new Date(timer.minSpawnTime).getTime();

          const state =
            minMs <= now
              ? `🟢 do ${discordTime(timer.maxSpawnTime)}`
              : `⏳ ${discordTime(timer.minSpawnTime)} – ${discordTime(timer.maxSpawnTime, "t")}`;

          return `**${escapeMarkdown(timer.npc.name)}** (${timer.npc.lvl}) · ${escapeMarkdown(timer.world)} — ${state}`;
        });

        return {
          embeds: [
            lootlogEmbed(
              record.world
                ? `📌 Timery na żywo · ${record.world}`
                : "📌 Timery na żywo",
            )
              .setDescription(
                lines.length === 0
                  ? COMMAND_TEXT.timers.empty
                  : lines.join("\n"),
              )
              .setFooter({ text: "Aktualizowane automatycznie przez Lootlog" }),
          ],
          components: [
            refreshRow,
            ...openInLootlog(webAppUrl, record.guildId, "/timers"),
          ],
        };
      }

      if (record.kind === "reservations") {
        const spots = (yield* session.api.listGuildReservationSpots).slice(
          0,
          20,
        );

        const lines = spots.map((spot) => {
          const current = spot.currentReservation;

          const state = current
            ? COMMAND_TEXT.reservations.taken(
                escapeMarkdown(current.author.displayName),
                discordTime(current.endsAt, "t"),
              )
            : COMMAND_TEXT.reservations.free;

          return `**${escapeMarkdown(spot.name)}** (${spot.level}) — ${state}`;
        });

        return {
          embeds: [
            lootlogEmbed("📌 Rezerwacje na żywo")
              .setDescription(
                lines.length === 0
                  ? COMMAND_TEXT.reservations.spotsEmpty
                  : lines.join("\n"),
              )
              .setFooter({ text: "Aktualizowane automatycznie przez Lootlog" }),
          ],
          components: [
            refreshRow,
            ...openInLootlog(webAppUrl, record.guildId, "/reservations"),
          ],
        };
      }

      const events = yield* session.api.listGuildEvents;

      const activeEvent =
        events.find((event) => event.active) ?? events[0] ?? null;

      if (!activeEvent) {
        return {
          embeds: [
            lootlogEmbed("📌 Event na żywo").setDescription(
              COMMAND_TEXT.events.none,
            ),
          ],
          components: [refreshRow],
        };
      }

      const heroes = yield* session.api.listEventMaps(activeEvent.id);

      const embed = lootlogEmbed(`📌 Event na żywo · ${activeEvent.name}`)
        .setDescription(`🌍 ${escapeMarkdown(activeEvent.world)}`)
        .setFooter({ text: "Aktualizowane automatycznie przez Lootlog" });

      for (const hero of heroes.slice(0, 8)) {
        const lines = hero.maps.slice(0, 8).map((map) => {
          const members = map.assignedMembers
            .map((member) => escapeMarkdown(member.name))
            .join(", ");

          return `${map.assignedMembers.length > 0 ? "🟢" : "⚪"} **${escapeMarkdown(map.mapName)}** — ${members || "_wolna_"}`;
        });

        if (lines.length > 0) {
          embed.addFields({
            name: hero.npcName.slice(0, 256),
            value: lines.join("\n").slice(0, 1024),
          });
        }
      }

      return {
        embeds: [embed],
        components: [
          refreshRow,
          ...openInLootlog(
            webAppUrl,
            record.guildId,
            `/events/${encodeURIComponent(activeEvent.id)}`,
          ),
        ],
      };
    });

  const editBoardMessage = (record: LiveBoardRecord) =>
    Effect.gen(function* () {
      const rendered = yield* renderBoard(record);

      const channel = yield* Effect.tryPromise(() =>
        client.channels.fetch(record.channelId),
      );

      if (!channel || !channel.isTextBased() || !("messages" in channel)) {
        boards.delete(boardKey(record.channelId, record.kind));

        return;
      }

      yield* Effect.tryPromise(() =>
        channel.messages.edit(record.messageId, {
          embeds: [...rendered.embeds],
          components: [...rendered.components],
        }),
      );

      boards.set(boardKey(record.channelId, record.kind), {
        ...record,
        updatedAtMs: Date.now(),
      });
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("Live board update failed", cause),
      ),
    );

  const register = (record: LiveBoardRecord) => {
    boards.set(boardKey(record.channelId, record.kind), record);
  };

  const remove = (channelId: string, kind: LiveBoardKind) => {
    const key = boardKey(channelId, kind);
    const pending = pendingTimers.get(key);

    if (pending) {
      clearTimeout(pending);
      pendingTimers.delete(key);
    }

    return boards.delete(key);
  };

  const scheduleGuildRefresh = (
    guildId: string,
    kind: LiveBoardKind,
    run: (
      effect: Effect.Effect<void, never, LootlogClient | BotConfig>,
    ) => void,
  ) => {
    for (const [key, record] of boards.entries()) {
      if (record.guildId !== guildId || record.kind !== kind) continue;

      if (pendingTimers.has(key)) continue;

      const elapsed = Date.now() - record.updatedAtMs;
      const delay = Math.max(0, MIN_EDIT_INTERVAL_MS - elapsed);

      const timer = setTimeout(() => {
        pendingTimers.delete(key);
        const latest = boards.get(key);

        if (latest) run(editBoardMessage(latest));
      }, delay);

      pendingTimers.set(key, timer);
    }
  };

  return {
    register,
    remove,
    renderBoard,
    scheduleGuildRefresh,
  };
};

export type LiveBoards = ReturnType<typeof makeLiveBoards>;
