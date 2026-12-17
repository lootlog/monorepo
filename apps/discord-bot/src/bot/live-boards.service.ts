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
import { CommandFailure, LootlogClient } from "#src/commands/lootlog-client";
import {
  discordTime,
  lootlogEmbed,
  openInLootlog,
} from "#src/commands/slash-command";

import type {
  RpcLiveBoard,
  RpcClaimLiveBoardInput,
  RpcClaimLiveBoardResult,
  RpcFinishLiveBoardInput,
} from "@lootlog/rpc/api";

type Board = typeof RpcLiveBoard.Type;

export type LiveBoardKind = Board["kind"];

type Key = Pick<Board, "guildId" | "channelId" | "kind">;

type Settings = Key & {
  readonly ownerDiscordId: string;
  readonly world?: string | undefined;
};

type Claim = typeof RpcClaimLiveBoardResult.Type;

type Request = typeof RpcClaimLiveBoardInput.Type;

type Completion = Pick<
  typeof RpcFinishLiveBoardInput.Type,
  "action" | "board" | "digest"
>;

type Outcome =
  | "saved"
  | "unchanged"
  | "removed"
  | "missing"
  | "failed"
  | "updated"
  | "limit"
  | "busy"
  | "cooldown";

export const LIVE_BOARD_REFRESH_PREFIX = "ll:lb:ref";

const isMissing = (error: DiscordAPIError, code: RESTJSONErrorCodes) =>
  error.status === 404 && Number(error.code) === code;

const discordCall = <A>(call: () => Promise<A>) =>
  Effect.tryPromise({
    try: call,
    catch: (error) =>
      error instanceof DiscordAPIError
        ? error
        : new CommandFailure({ reason: "unavailable" }),
  });

const finish = (
  status: Outcome,
  action: Completion["action"],
  board: Board | null = null,
  digest: string | null = null,
) => ({ status, completion: { action, board, digest } });

export const makeLiveBoards = (client: Client) => {
  const renderBoard = (
    record: Settings,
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

  const channelFor = Effect.fnUntraced(function* (channelId: string) {
    const channel = yield* discordCall(() => client.channels.fetch(channelId));

    if (!channel || !channel.isTextBased() || !("messages" in channel)) {
      return yield* new CommandFailure({ reason: "unavailable" });
    }

    return channel;
  });

  const remove = Effect.fnUntraced(function* (board: Board) {
    const channel = yield* channelFor(board.channelId);

    yield* discordCall(() => channel.messages.delete(board.messageId)).pipe(
      Effect.catchIf(
        (error) =>
          error instanceof DiscordAPIError &&
          error.code === RESTJSONErrorCodes.MissingPermissions,
        () =>
          discordCall(() =>
            channel.messages.edit(board.messageId, {
              content: COMMAND_TEXT.boards.disabledNotice,
              embeds: [],
              components: [],
            }),
          ),
      ),
    );

    return finish("removed", "delete");
  });

  const write = Effect.fnUntraced(function* (
    settings: Settings,
    claim: Claim,
    publishing: boolean,
  ) {
    const rendered = yield* renderBoard(settings).pipe(
      Effect.timeout("30 seconds"),
    );

    const digest = new Bun.CryptoHasher("sha256")
      .update(JSON.stringify(rendered))
      .digest("hex");

    const existing = claim.board;
    const identical = existing && digest === claim.digest;

    if (identical && !publishing && !claim.verifyMessage)
      return finish("unchanged", "release");

    const channel = yield* channelFor(settings.channelId);

    const payload = {
      embeds: [...rendered.embeds],
      components: [...rendered.components],
    };

    const message = existing
      ? yield* discordCall(() =>
          identical
            ? channel.messages.fetch({
                message: existing.messageId,
                force: true,
                cache: false,
              })
            : channel.messages.edit(existing.messageId, payload),
        ).pipe(
          Effect.catchIf(
            (error) =>
              publishing &&
              error instanceof DiscordAPIError &&
              isMissing(error, RESTJSONErrorCodes.UnknownMessage),
            () => Effect.succeed(null),
          ),
        )
      : null;

    if (!channel.isSendable() || (!message && !publishing)) {
      return yield* new CommandFailure({ reason: "unavailable" });
    }

    const sent =
      message ??
      (yield* discordCall<{ id: string }>(() => channel.send(payload)));

    const board = {
      ...settings,
      messageId: sent.id,
      world: settings.world ?? null,
    };

    return finish(
      publishing ? "saved" : identical ? "unchanged" : "updated",
      "save",
      board,
      digest,
    );
  });

  const apply = (request: Request, claim: Claim, settings?: Settings) => {
    if (settings) return write(settings, claim, true);

    if (!claim.board) return Effect.succeed(finish("missing", "release"));

    if (request.action === "remove") return remove(claim.board);

    return write(
      { ...claim.board, world: claim.board.world ?? undefined },
      claim,
      false,
    );
  };

  const execute = Effect.fn("discord.liveBoard")(
    function* (request: Request, settings?: Settings) {
      const api = yield* LootlogClient;
      const claim = yield* api.claimLiveBoard(request);

      if (claim.status !== "claimed")
        return { status: claim.status, retryMs: claim.retryMs };

      const token = claim.token;

      if (!token) return yield* new CommandFailure({ reason: "unavailable" });

      const { guildId, channelId, kind } = request;
      const key = { guildId, channelId, kind, token };

      const result = yield* apply(request, claim, settings).pipe(
        Effect.catchIf(
          (error) =>
            error instanceof DiscordAPIError &&
            (isMissing(error, RESTJSONErrorCodes.UnknownChannel) ||
              isMissing(error, RESTJSONErrorCodes.UnknownMessage)),
          () =>
            Effect.succeed(
              finish(
                request.action === "remove" ? "removed" : "missing",
                "delete",
              ),
            ),
        ),
        Effect.onError(() =>
          api
            .finishLiveBoard({
              ...key,
              action: "release",
              board: null,
              digest: null,
            })
            .pipe(Effect.ignoreCause),
        ),
      );

      const completed = yield* api.finishLiveBoard({
        ...key,
        ...result.completion,
      });

      if (!completed)
        return yield* new CommandFailure({ reason: "unavailable" });

      return { status: result.status, retryMs: 0 };
    },
    Effect.catchCause(() =>
      Effect.logWarning("Live board operation failed").pipe(
        Effect.as({ status: "failed" as const, retryMs: 0 }),
      ),
    ),
  );

  const publishBoard = (settings: Settings) => {
    const { guildId, channelId, kind } = settings;

    return execute(
      { guildId, channelId, kind, action: "publish", messageId: null },
      settings,
    ).pipe(Effect.map((result) => result.status));
  };

  const removeBoard = (
    guildId: string,
    channelId: string,
    kind: LiveBoardKind,
  ) =>
    execute({
      guildId,
      channelId,
      kind,
      action: "remove",
      messageId: null,
    }).pipe(Effect.map((result) => result.status));

  const buttonCooldowns = new Map<string, number>();

  const refreshBoard = Effect.fnUntraced(function* (
    input: Key & { readonly messageId: string | null },
  ) {
    const { messageId } = input;

    if (messageId === null) return yield* execute({ ...input, action: "auto" });

    const now = yield* Clock.currentTimeMillis;
    const until = buttonCooldowns.get(messageId);

    if (until === Infinity) return { status: "busy" as const, retryMs: 1000 };

    if (until && until > now)
      return { status: "cooldown" as const, retryMs: until - now };

    buttonCooldowns.set(messageId, Infinity);

    const result = yield* execute({ ...input, action: "manual" }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          buttonCooldowns.delete(messageId);
        }),
      ),
    );

    if (result.status === "cooldown") {
      const expiresAt = now + result.retryMs;
      buttonCooldowns.set(messageId, expiresAt);
      setTimeout(() => {
        if (buttonCooldowns.get(messageId) === expiresAt)
          buttonCooldowns.delete(messageId);
      }, result.retryMs).unref();
    }

    return result;
  });

  const refreshChannel = Effect.fnUntraced(function* (key: Key) {
    while (true) {
      const result = yield* refreshBoard({ ...key, messageId: null });

      if (result.status !== "busy" && result.status !== "cooldown") return;

      yield* Effect.sleep(Math.max(1000, result.retryMs));
    }
  });

  const pending = new Map<string, { dirty: boolean }>();

  const scheduleGuildRefresh = (
    guildId: string,
    kind: LiveBoardKind,
    run: (
      effect: Effect.Effect<void, never, LootlogClient | BotConfig>,
    ) => void,
  ) => {
    const key = `${guildId}:${kind}`;
    const current = pending.get(key);

    if (current) {
      current.dirty = true;

      return;
    }

    const state = { dirty: false };
    pending.set(key, state);

    run(
      Effect.gen(function* () {
        const api = yield* LootlogClient;

        do {
          yield* Effect.sleep("500 millis");
          state.dirty = false;
          const channels = yield* api.listLiveBoards({ guildId, kind });

          yield* Effect.forEach(
            channels,
            (channelId) => refreshChannel({ guildId, channelId, kind }),
            { concurrency: 5, discard: true },
          );
        } while (state.dirty);
      }).pipe(
        Effect.catchCause(() =>
          Effect.logWarning("Failed to refresh live boards"),
        ),
        Effect.ensuring(
          Effect.sync(() => {
            pending.delete(key);
          }),
        ),
      ),
    );
  };

  return { publishBoard, removeBoard, refreshBoard, scheduleGuildRefresh };
};

export type LiveBoards = ReturnType<typeof makeLiveBoards>;
