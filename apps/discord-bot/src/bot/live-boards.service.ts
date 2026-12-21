import { sharedEventDigest } from "./event-board-audience.js";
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
import { readCurrentTimers, spawnWindow } from "#src/commands/timer-commands";
import { BotConfig } from "#src/config/bot-config";
import { eventBoardComponentHandler } from "#src/commands/event-commands";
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
  const renderBoard = Effect.fnUntraced(function* (record: Settings) {
    const { webAppUrl } = yield* BotConfig;
    const lootlog = yield* LootlogClient;

    const refreshRow =
      new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${LIVE_BOARD_REFRESH_PREFIX}:${record.kind}`)
          .setLabel(`🔄 ${COMMAND_TEXT.buttons.refresh}`)
          .setStyle(ButtonStyle.Secondary),
      );

    if (record.kind === "event-alerts" || record.kind === "event-audit") {
      const body = yield* sharedEventDigest(
        client,
        record,
        yield* Clock.currentTimeMillis,
      ).pipe(
        Effect.timeout("15 seconds"),
        Effect.orElseSucceed(() => undefined),
      );

      const title =
        record.kind === "event-audit"
          ? COMMAND_TEXT.boards.audit
          : COMMAND_TEXT.boards.alerts;

      const button = new ButtonBuilder()
        .setStyle(ButtonStyle.Secondary)
        .setCustomId(
          eventBoardComponentHandler.prefix +
            ":" +
            (record.kind === "event-audit" ? "zmiany" : "alerty"),
        )
        .setLabel(title);

      return {
        embed: lootlogEmbed(title).setDescription(
          body ?? COMMAND_TEXT.events.privateBoard,
        ),
        components: [
          refreshRow.addComponents(button),
          ...openInLootlog(webAppUrl, record.guildId, "/events"),
        ],
      };
    }

    const session = yield* lootlog.member(
      record.guildId,
      record.ownerDiscordId,
    );

    if (record.kind !== "event") {
      const timers = record.kind === "timers";

      const title = timers
        ? COMMAND_TEXT.boards.timersTitle(record.world)
        : COMMAND_TEXT.boards.reservationsTitle;

      const empty = timers
        ? COMMAND_TEXT.timers.empty
        : COMMAND_TEXT.reservations.spotsEmpty;

      const lines: string[] = [];

      if (timers) {
        const active = yield* readCurrentTimers(session, record.world);
        const now = yield* Clock.currentTimeMillis;

        for (const timer of active.slice(0, 20)) {
          lines.push(
            `**${escapeMarkdown(timer.npc.name)}** (${timer.npc.lvl}) · ${escapeMarkdown(timer.world)} — ${spawnWindow(timer, now)}`,
          );
        }
      } else {
        const spots = yield* session.api.listGuildReservationSpots;

        for (const spot of spots.slice(0, 20)) {
          const current = spot.currentReservation;

          const state = current
            ? COMMAND_TEXT.reservations.taken(
                escapeMarkdown(current.author.displayName),
                discordTime(current.endsAt, "t"),
              )
            : COMMAND_TEXT.reservations.free;

          lines.push(
            `**${escapeMarkdown(spot.name)}** (${spot.level}) — ${state}`,
          );
        }
      }

      return {
        embed: lootlogEmbed(title.slice(0, 256))
          .setDescription(
            lines.length === 0 ? empty : lines.join("\n").slice(0, 4096),
          )
          .setFooter({ text: COMMAND_TEXT.boards.autoUpdateFooter }),
        components: [
          refreshRow,
          ...openInLootlog(webAppUrl, record.guildId, `/${record.kind}`),
        ],
      };
    }

    const actions =
      new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
        Object.entries(COMMAND_TEXT.events.boardActions).map(
          ([action, label]) =>
            new ButtonBuilder()
              .setStyle(ButtonStyle.Secondary)
              .setCustomId(eventBoardComponentHandler.prefix + ":" + action)
              .setLabel(label),
        ),
      );

    return {
      embed: lootlogEmbed(COMMAND_TEXT.boards.eventTitle()).setDescription(
        COMMAND_TEXT.events.privateBoard,
      ),
      components: [
        actions,
        ...openInLootlog(webAppUrl, record.guildId, "/events"),
      ],
    };
  });

  const channelFor = Effect.fnUntraced(function* ({ guildId, channelId }: Key) {
    const channel = yield* discordCall(() => client.channels.fetch(channelId));

    if (
      !channel ||
      !("guildId" in channel) ||
      channel.guildId !== guildId ||
      !channel.isSendable()
    ) {
      return yield* new CommandFailure({ reason: "unavailable" });
    }

    return channel;
  });

  const remove = Effect.fnUntraced(function* (board: Board) {
    const channel = yield* channelFor(board);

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
    const { embed, components } = yield* renderBoard(settings).pipe(
      Effect.timeout("30 seconds"),
    );

    const { timestamp, ...content } = embed.toJSON();
    const rows = components.map((row) => row.toJSON());

    const digest = new Bun.CryptoHasher("sha256")
      .update(JSON.stringify({ content, rows }))
      .digest("hex");

    const existing = claim.board;
    const identical = existing && digest === claim.digest;

    if (identical && !publishing && !claim.verifyMessage)
      return finish("unchanged", "release");

    const channel = yield* channelFor(settings);

    const payload = {
      embeds: [{ ...content, timestamp }],
      components: rows,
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

    if (!message && !publishing) {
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
