import type {
  RpcClaimLiveBoardInput,
  RpcClaimLiveBoardResult,
  RpcFinishLiveBoardInput,
  RpcLiveBoardKind,
} from "@lootlog/rpc/api";
import { RpcUnavailableError } from "@lootlog/rpc/errors";
import { and, count, eq, gt, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { discordLiveBoardTable as boards } from "#src/database/drizzle/notification.schema";
import { guildTable } from "#src/database/drizzle/organization.schema";

type Claim = typeof RpcClaimLiveBoardInput.Type;

type Finish = typeof RpcFinishLiveBoardInput.Type;

type ClaimResult = typeof RpcClaimLiveBoardResult.Type;

type BoardKey = Pick<Claim, "guildId" | "channelId" | "kind">;

type BoardRow = typeof boards.$inferSelect;

const MAX_BOARDS_PER_GUILD = 5;

const AUTO_INTERVAL_MS = 20_000;

const BUTTON_INTERVAL_MS = 15_000;

const now = sql`statement_timestamp()`;

const boardWhere = (key: BoardKey) =>
  and(
    eq(boards.guildId, key.guildId),
    eq(boards.channelId, key.channelId),
    eq(boards.kind, key.kind),
  );

const unavailable = () =>
  new RpcUnavailableError({ message: "Live boards unavailable" });

const declined = (
  status: Exclude<ClaimResult["status"], "claimed">,
  retryMs = 0,
): ClaimResult => ({
  status,
  retryMs,
  token: null,
  board: null,
  digest: null,
});

const checkClaim = (
  input: Claim,
  row: BoardRow,
  nowMs: number,
): ClaimResult | undefined => {
  if (
    input.action === "manual" &&
    (!input.messageId || input.messageId !== row.messageId)
  )
    return declined("missing");

  if (row.leaseUntil && row.leaseUntil.getTime() > nowMs)
    return declined("busy", 1000);

  const next =
    input.action === "manual" && row.buttonAt
      ? row.buttonAt.getTime() + BUTTON_INTERVAL_MS
      : input.action === "auto" && row.refreshAt
        ? row.refreshAt.getTime() + AUTO_INTERVAL_MS
        : 0;

  if (next > nowMs) return declined("cooldown", next - nowMs);
};

const claimBoard = (database: ApiDatabaseValue, input: Claim) =>
  database.transaction((tx) =>
    Effect.gen(function* () {
      if (input.action === "publish") {
        const [guild] = yield* tx
          .select({ id: guildTable.id })
          .from(guildTable)
          .where(eq(guildTable.id, input.guildId))
          .for("no key update");

        if (!guild) return declined("missing");
        yield* tx
          .delete(boards)
          .where(
            and(
              eq(boards.guildId, input.guildId),
              isNull(boards.messageId),
              lte(boards.leaseUntil, now),
            ),
          );
      }

      const [current] = yield* tx
        .select({
          row: boards,
          nowMs:
            sql<number>`floor(extract(epoch from clock_timestamp()) * 1000)`.mapWith(
              Number,
            ),
        })
        .from(boards)
        .where(boardWhere(input))
        .for("update");

      const key = {
        guildId: input.guildId,
        channelId: input.channelId,
        kind: input.kind,
      };

      const token = crypto.randomUUID();

      const lease = {
        leaseToken: token,
        leaseUntil: sql`${now} + interval '120 seconds'`,
      };

      if (!current) {
        if (input.action !== "publish") return declined("missing");

        const [total] = yield* tx
          .select({ value: count() })
          .from(boards)
          .where(eq(boards.guildId, input.guildId));

        if (total && total.value >= MAX_BOARDS_PER_GUILD)
          return declined("limit");
        yield* tx.insert(boards).values({ ...key, ...lease });

        return {
          status: "claimed",
          retryMs: 0,
          token,
          board: null,
          digest: null,
        } satisfies ClaimResult;
      }

      const { row, nowMs } = current;
      const rejection = checkClaim(input, row, nowMs);

      if (rejection) return rejection;

      if (!row.messageId || !row.ownerDiscordId) return declined("missing");
      yield* tx
        .update(boards)
        .set({
          ...lease,
          refreshAt:
            input.action === "auto" || input.action === "manual"
              ? now
              : undefined,
          buttonAt: input.action === "manual" ? now : undefined,
        })
        .where(boardWhere(input));

      return {
        status: "claimed",
        retryMs: 0,
        token,
        board: {
          ...key,
          messageId: row.messageId,
          world: row.world,
          ownerDiscordId: row.ownerDiscordId,
        },
        digest: row.digest,
        verifyMessage:
          input.action === "auto" &&
          nowMs - row.updatedAt.getTime() > 3_600_000,
      } satisfies ClaimResult;
    }),
  );

const finishBoard = Effect.fnUntraced(function* (
  database: ApiDatabaseValue,
  input: Finish,
) {
  const owned = and(
    boardWhere(input),
    eq(boards.leaseToken, input.token),
    gt(boards.leaseUntil, now),
  );

  const unlock = { leaseUntil: null };

  if (input.action === "save") {
    const { board } = input;

    if (
      !board ||
      board.guildId !== input.guildId ||
      board.channelId !== input.channelId ||
      board.kind !== input.kind ||
      !board.messageId ||
      !board.ownerDiscordId
    )
      return false;

    const saved = yield* database
      .update(boards)
      .set({
        ...unlock,
        messageId: board.messageId,
        ownerDiscordId: board.ownerDiscordId,
        world: board.world,
        digest: input.digest,
        refreshAt: now,
        updatedAt: now,
      })
      .where(owned)
      .returning({ id: boards.id });

    if (saved.length) return true;

    const [current] = yield* database
      .select({
        messageId: boards.messageId,
        digest: boards.digest,
        owner: boards.ownerDiscordId,
        world: boards.world,
      })
      .from(boards)
      .where(
        and(
          boardWhere(input),
          eq(boards.leaseToken, input.token),
          isNull(boards.leaseUntil),
        ),
      );

    return (
      current?.messageId === board.messageId &&
      current.digest === input.digest &&
      current.owner === board.ownerDiscordId &&
      current.world === board.world
    );
  }

  if (input.action === "release") {
    const released = yield* database
      .update(boards)
      .set(unlock)
      .where(and(owned, isNotNull(boards.messageId)))
      .returning({ id: boards.id });

    if (released.length > 0) return true;
  }

  const deleted = yield* database
    .delete(boards)
    .where(
      and(
        owned,
        input.action === "release" ? isNull(boards.messageId) : undefined,
      ),
    )
    .returning({ id: boards.id });

  if (deleted.length) return true;

  const [current] = yield* database
    .select({ token: boards.leaseToken, until: boards.leaseUntil })
    .from(boards)
    .where(boardWhere(input));

  return (
    !current ||
    (input.action === "release" &&
      current.token === input.token &&
      current.until === null)
  );
});

export const makeLiveBoardHandlers = (database: ApiDatabaseValue) => ({
  listLiveBoards: ({
    guildId,
    kind,
  }: {
    guildId: string;
    kind: typeof RpcLiveBoardKind.Type;
  }) =>
    database
      .select({ channelId: boards.channelId })
      .from(boards)
      .where(
        and(
          eq(boards.guildId, guildId),
          eq(boards.kind, kind),
          isNotNull(boards.messageId),
        ),
      )
      .pipe(
        Effect.mapBoth({
          onSuccess: (rows) => rows.map((row) => row.channelId),
          onFailure: unavailable,
        }),
      ),
  claimLiveBoard: (
    input: Claim,
  ): Effect.Effect<ClaimResult, RpcUnavailableError> =>
    claimBoard(database, input).pipe(Effect.mapError(unavailable)),
  finishLiveBoard: (input: Finish) =>
    finishBoard(database, input).pipe(Effect.mapError(unavailable)),
});
