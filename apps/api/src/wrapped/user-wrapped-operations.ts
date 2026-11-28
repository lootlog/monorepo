import { pickWrappedTitle } from "@lootlog/domain/wrapped";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import type { WrappedStyle } from "@lootlog/schema/wrapped";
import { and, eq, sql } from "drizzle-orm";
import { DateTime, Effect, Option, Schema } from "effect";
import {
  UserWrappedPayload,
  WrappedStoredStyle,
  WrappedTitle,
  type UserWrappedGameTitleResponse,
  type UserWrappedResponse,
  type UserWrappedShareResponse,
} from "#src/contracts/loots/wrapped-schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { userWrappedTable } from "#src/database/drizzle/user.schema";
import { makeShareToken } from "#src/shared/share-token";
import {
  wrappedYearStart,
  type UserWrappedCompute,
  type WrappedCaller,
} from "./user-wrapped.js";

const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;

const decodePayload = Schema.decodeUnknownOption(UserWrappedPayload);

const decodeTitle = Schema.decodeUnknownOption(WrappedTitle);

const decodeStyle = (style: string | null) =>
  Option.getOrNull(Schema.decodeUnknownOption(WrappedStoredStyle)(style));

export const isWrappedCurrent = (computedAt: Date, year: number, now: Date) => {
  const yearEnd = DateTime.toEpochMillis(wrappedYearStart(year + 1));

  return (
    computedAt.getTime() >= yearEnd ||
    now.getTime() - computedAt.getTime() < REFRESH_AFTER_MS
  );
};

export const makeUserWrappedOperations = (
  database: typeof ApiDatabase.Service,
  compute: UserWrappedCompute,
) => {
  const ownRow = (caller: WrappedCaller, year: number) =>
    and(
      eq(userWrappedTable.userId, caller.userId),
      eq(userWrappedTable.year, year),
    );

  const get = Effect.fn("wrapped.get")(function* (
    caller: WrappedCaller,
    year: number,
  ) {
    const now = yield* DateTime.nowAsDate;

    const [stored] = yield* database
      .select()
      .from(userWrappedTable)
      .where(ownRow(caller, year));

    const current =
      stored && isWrappedCurrent(stored.computedAt, year, now)
        ? Option.getOrUndefined(
            Option.all({
              payload: decodePayload(stored.payload),
              title: decodeTitle(stored.title),
            }),
          )
        : undefined;

    const share = {
      style: decodeStyle(stored?.style ?? null),
      shareToken: stored?.shareToken ?? null,
    };

    if (stored && current) {
      const response: UserWrappedResponse = {
        ...current.payload,
        ...share,
        title: current.title,
        titleShownInGame: stored.titleShownInGame,
        computedAt: stored.computedAt.toISOString(),
      };

      return response;
    }

    const payload = yield* compute(caller, year);
    const title = pickWrappedTitle(payload);

    yield* database
      .insert(userWrappedTable)
      .values({ userId: caller.userId, year, payload, title, computedAt: now })
      .onConflictDoUpdate({
        target: [userWrappedTable.userId, userWrappedTable.year],
        set: { payload, title, computedAt: now },
      });

    const response: UserWrappedResponse = {
      ...payload,
      ...share,
      title,
      titleShownInGame: stored?.titleShownInGame ?? false,
      computedAt: now.toISOString(),
    };

    return response;
  });

  const toShare = (
    row: Pick<typeof userWrappedTable.$inferSelect, "style" | "shareToken">,
  ): UserWrappedShareResponse => ({
    style: decodeStyle(row.style),
    shareToken: row.shareToken,
  });

  return {
    get,
    share: Effect.fn("wrapped.share")(function* (
      caller: WrappedCaller,
      year: number,
      style: WrappedStyle,
    ) {
      yield* get(caller, year);
      const now = yield* DateTime.nowAsDate;

      const [row] = yield* database
        .update(userWrappedTable)
        .set({
          style,
          shareToken: sql`coalesce(${userWrappedTable.shareToken}, ${makeShareToken()})`,
          sharedAt: sql`coalesce(${userWrappedTable.sharedAt}, ${now.toISOString()}::timestamptz)`,
        })
        .where(ownRow(caller, year))
        .returning({
          style: userWrappedTable.style,
          shareToken: userWrappedTable.shareToken,
        });

      return toShare(row ?? { style, shareToken: null });
    }),
    showTitle: Effect.fn("wrapped.showTitle")(function* (
      caller: WrappedCaller,
      year: number,
      shown: boolean,
    ) {
      yield* get(caller, year);

      yield* database
        .update(userWrappedTable)
        .set({ titleShownInGame: shown })
        .where(ownRow(caller, year));

      const response: UserWrappedGameTitleResponse = {
        titleShownInGame: shown,
      };

      return response;
    }),
    unshare: Effect.fn("wrapped.unshare")(function* (
      caller: WrappedCaller,
      year: number,
    ) {
      const [row] = yield* database
        .update(userWrappedTable)
        .set({ shareToken: null, sharedAt: null })
        .where(ownRow(caller, year))
        .returning({
          style: userWrappedTable.style,
          shareToken: userWrappedTable.shareToken,
        });

      return toShare(row ?? { style: null, shareToken: null });
    }),
  };
};

export interface SharedWrapped {
  readonly payload: UserWrappedPayload;
  readonly title: typeof WrappedTitle.Type;
  readonly style: WrappedStyle | null;
  readonly computedAt: Date;
}

export const makeSharedWrappedReader = (database: typeof ApiDatabase.Service) =>
  Effect.fn("wrapped.shared")(function* (token: string) {
    const [row] = yield* database
      .select()
      .from(userWrappedTable)
      .where(eq(userWrappedTable.shareToken, token));

    const payload = row
      ? Option.getOrUndefined(decodePayload(row.payload))
      : undefined;

    if (!row || !payload)
      return yield* new ResourceNotFoundError("Wrapped not found");

    const shared: SharedWrapped = {
      payload,
      title: Option.getOrElse(decodeTitle(row.title), () =>
        pickWrappedTitle(payload),
      ),
      style: decodeStyle(row.style),
      computedAt: row.computedAt,
    };

    return shared;
  });

export type UserWrappedOperations = ReturnType<
  typeof makeUserWrappedOperations
>;
