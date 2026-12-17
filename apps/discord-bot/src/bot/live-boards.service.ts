import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  DiscordAPIError,
  RESTJSONErrorCodes,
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
              ? COMMAND_TEXT.timers.windowOpen(discordTime(timer.maxSpawnTime))
              : COMMAND_TEXT.timers.window(
                  discordTime(timer.minSpawnTime),
                  discordTime(timer.maxSpawnTime, "t"),
                );

          return `**${escapeMarkdown(timer.npc.name)}** (${timer.npc.lvl}) · ${escapeMarkdown(timer.world)} — ${state}`;
        });

        return {
          embeds: [
            lootlogEmbed(COMMAND_TEXT.boards.timersTitle(record.world))
              .setDescription(
                lines.length === 0
                  ? COMMAND_TEXT.timers.empty
                  : lines.join("\n"),
              )
              .setFooter({ text: COMMAND_TEXT.boards.autoUpdateFooter }),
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
            lootlogEmbed(COMMAND_TEXT.boards.reservationsTitle)
              .setDescription(
                lines.length === 0
                  ? COMMAND_TEXT.reservations.spotsEmpty
                  : lines.join("\n"),
              )
              .setFooter({ text: COMMAND_TEXT.boards.autoUpdateFooter }),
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
            lootlogEmbed(COMMAND_TEXT.boards.eventTitle()).setDescription(
              COMMAND_TEXT.events.none,
            ),
          ],
          components: [refreshRow],
        };
      }

      const heroes = yield* session.api.listEventMaps(activeEvent.id);

      const embed = lootlogEmbed(
        COMMAND_TEXT.boards.eventTitle(activeEvent.name),
      )
        .setDescription(`🌍 ${escapeMarkdown(activeEvent.world)}`)
        .setFooter({ text: COMMAND_TEXT.boards.autoUpdateFooter });

      for (const hero of heroes.slice(0, 8)) {
        const lines = hero.maps.slice(0, 8).map((map) => {
          const members = map.assignedMembers
            .map((member) => escapeMarkdown(member.name))
            .join(", ");

          return `${map.assignedMembers.length > 0 ? "🟢" : "⚪"} **${escapeMarkdown(map.mapName)}** — ${members || COMMAND_TEXT.boards.freeMap}`;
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

  const rehydrate = Effect.gen(function* () {
    const lootlog = yield* LootlogClient;
    const stored = yield* lootlog.listAllLiveBoards;

    for (const row of stored) {
      boards.set(boardKey(row.channelId, row.kind), {
        guildId: row.guildId,
        channelId: row.channelId,
        messageId: row.messageId,
        kind: row.kind,
        world: row.world ?? undefined,
        ownerDiscordId: row.ownerDiscordId,
        updatedAtMs: 0,
      });
    }
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.logWarning("Failed to rehydrate live boards", cause),
    ),
  );

  const publishBoard = (options: {
    readonly guildId: string;
    readonly channelId: string;
    readonly kind: LiveBoardKind;
    readonly world?: string | undefined;
    readonly ownerDiscordId: string;
  }) =>
    Effect.gen(function* () {
      const lootlog = yield* LootlogClient;
      const key = boardKey(options.channelId, options.kind);
      const existing = boards.get(key);

      const rendered = yield* renderBoard({
        ...options,
        messageId: existing?.messageId ?? "",
        updatedAtMs: Date.now(),
      });

      const channel = yield* Effect.tryPromise(() =>
        client.channels.fetch(options.channelId),
      );

      if (!channel || !channel.isTextBased() || !channel.isSendable()) {
        return false;
      }

      let messageId = existing?.messageId;

      if (messageId && "messages" in channel) {
        const existingMessageId = messageId;

        const edited = yield* Effect.tryPromise(() =>
          channel.messages.edit(existingMessageId, {
            embeds: [...rendered.embeds],
            components: [...rendered.components],
          }),
        ).pipe(
          Effect.catchIf(
            ({ cause }) =>
              cause instanceof DiscordAPIError &&
              cause.code === RESTJSONErrorCodes.UnknownMessage,
            () => Effect.succeed(null),
          ),
        );

        if (!edited) messageId = undefined;
      }

      if (!messageId) {
        const sent = yield* Effect.tryPromise(async () => {
          const message = await channel.send({
            embeds: [...rendered.embeds],
            components: [...rendered.components],
          });

          return message;
        });

        messageId = sent.id;
      }

      yield* lootlog.upsertLiveBoard({
        guildId: options.guildId,
        channelId: options.channelId,
        messageId,
        kind: options.kind,
        world: options.world ?? null,
        ownerDiscordId: options.ownerDiscordId,
      });

      boards.set(key, {
        ...options,
        messageId,
        updatedAtMs: Date.now(),
      });

      return true;
    }).pipe(Effect.catchCause(() => Effect.succeed(false)));

  const removeBoard = (
    guildId: string,
    channelId: string,
    kind: LiveBoardKind,
  ) =>
    Effect.gen(function* () {
      const lootlog = yield* LootlogClient;
      const key = boardKey(channelId, kind);
      const pending = pendingTimers.get(key);

      if (pending) {
        clearTimeout(pending);
        pendingTimers.delete(key);
      }

      const existing = boards.get(key);

      boards.delete(key);

      const { deletedMessageId } = yield* lootlog
        .deleteLiveBoard({ guildId, channelId, kind })
        .pipe(
          Effect.catchCause(() => Effect.succeed({ deletedMessageId: null })),
        );

      const messageId = deletedMessageId ?? existing?.messageId ?? null;

      if (!messageId) return false;

      const channel = yield* Effect.tryPromise(() =>
        client.channels.fetch(channelId),
      ).pipe(Effect.catchCause(() => Effect.succeed(null)));

      if (channel && channel.isTextBased() && "messages" in channel) {
        yield* Effect.tryPromise(() => channel.messages.delete(messageId)).pipe(
          Effect.catchCause(() =>
            Effect.tryPromise(() =>
              channel.messages.edit(messageId, {
                content: COMMAND_TEXT.boards.disabledNotice,
                embeds: [],
                components: [],
              }),
            ).pipe(Effect.catchCause(() => Effect.void)),
          ),
        );
      }

      return true;
    });

  const getBoard = (channelId: string, kind: LiveBoardKind) =>
    boards.get(boardKey(channelId, kind));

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
    rehydrate,
    publishBoard,
    removeBoard,
    getBoard,
    renderBoard,
    scheduleGuildRefresh,
  };
};

export type LiveBoards = ReturnType<typeof makeLiveBoards>;
