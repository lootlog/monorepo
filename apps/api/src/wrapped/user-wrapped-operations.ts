import { pickWrappedTitle } from "@lootlog/domain/wrapped";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import type { WrappedStyle } from "@lootlog/schema/wrapped";
import { and, eq, sql } from "drizzle-orm";
import { DateTime, Effect, Option, Schema } from "effect";
import {
  UserWrappedPayload,
  WrappedStoredStyle,
  type PublicWrappedResponse,
  type UserWrappedGameTitleResponse,
  type UserWrappedResponse,
  type UserWrappedShareResponse,
  type UserWrappedTitleResponse,
  type WrappedTitle,
} from "#src/contracts/loots/wrapped-schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { userWrappedTable } from "#src/database/drizzle/user.schema";
import { DAY_MS, HOUR_MS } from "#src/kills/kill-stats-period";
import { makeInFlight } from "@lootlog/instrumentation/in-flight";
import { makeShareToken } from "#src/shared/share-token";
import {
  WRAPPED_SECTIONS,
  wrappedYearStart,
  type SettledWrappedSections,
  type UserWrappedCompute,
  type WrappedCaller,
} from "./user-wrapped.js";
import { decodeWrappedTitle } from "./wrapped-titles.js";

const REFRESH_AFTER_MS = DAY_MS;

const RETRY_UNAVAILABLE_AFTER_MS = HOUR_MS;

const FINAL_AFTER_YEAR_END_MS = DAY_MS;

const StoredUserWrapped = Schema.Struct({
  ...UserWrappedPayload.fields,
  unavailableSections: Schema.Array(Schema.Literals(WRAPPED_SECTIONS)),
});

type StoredUserWrapped = typeof StoredUserWrapped.Type;

const decodeStored = Schema.decodeUnknownOption(StoredUserWrapped);

const lootFields = UserWrappedPayload.fields.loots.fields;

const SharedWrappedPayload = Schema.Struct({
  ...UserWrappedPayload.fields,
  roster: UserWrappedPayload.fields.roster.pipe(
    Schema.withDecodingDefaultKey(
      Effect.succeed({
        characterCount: 0,
        characters: [],
        forgotten: null,
        worlds: [],
      }),
    ),
  ),
  loots: Schema.Struct({
    ...lootFields,
    rarestLegends: lootFields.rarestLegends.pipe(
      Schema.withDecodingDefaultKey(Effect.succeed([])),
    ),
    legendRank: lootFields.legendRank.pipe(
      Schema.withDecodingDefaultKey(Effect.succeed(null)),
    ),
    organizationLegendRank: lootFields.organizationLegendRank.pipe(
      Schema.withDecodingDefaultKey(Effect.succeed(null)),
    ),
  }),
});

const decodeShared = Schema.decodeUnknownOption(SharedWrappedPayload);

const decodeStyle = (style: string | null) =>
  Option.getOrNull(Schema.decodeUnknownOption(WrappedStoredStyle)(style));

const yearEndOf = (year: number) =>
  DateTime.toEpochMillis(wrappedYearStart(year + 1));

export const isWrappedCurrent = (
  wrapped: {
    readonly computedAt: Date;
    readonly year: number;
    readonly complete: boolean;
  },
  now: Date,
) => {
  const computedAt = wrapped.computedAt.getTime();
  const age = now.getTime() - computedAt;

  if (!wrapped.complete) return age < RETRY_UNAVAILABLE_AFTER_MS;

  return (
    computedAt >= yearEndOf(wrapped.year) + FINAL_AFTER_YEAR_END_MS ||
    age < REFRESH_AFTER_MS
  );
};

const sectionsSettledAfterYearEnd = (
  stored: StoredUserWrapped,
  computedAt: Date,
): SettledWrappedSections => {
  const settled: SettledWrappedSections = {};

  if (computedAt.getTime() < yearEndOf(stored.year)) return settled;

  if (!stored.unavailableSections.includes("pvp")) settled.pvp = stored.pvp;

  if (!stored.unavailableSections.includes("online"))
    settled.online = stored.online;

  return settled;
};

export const makeUserWrappedOperations = (
  database: typeof ApiDatabase.Service,
  compute: UserWrappedCompute,
) => {
  const inFlight = makeInFlight<UserWrappedResponse, unknown>();

  const ownRow = (caller: WrappedCaller, year: number) =>
    and(
      eq(userWrappedTable.userId, caller.userId),
      eq(userWrappedTable.year, year),
    );

  const read = Effect.fn("wrapped.get")(function* (
    caller: WrappedCaller,
    year: number,
  ) {
    const now = yield* DateTime.nowAsDate;

    const [row] = yield* database
      .select()
      .from(userWrappedTable)
      .where(ownRow(caller, year));

    const stored = row
      ? Option.getOrUndefined(decodeStored(row.payload))
      : undefined;

    const title = row
      ? Option.getOrUndefined(decodeWrappedTitle(row.title))
      : undefined;

    const share = {
      style: decodeStyle(row?.style ?? null),
      shareToken: row?.shareToken ?? null,
    };

    if (
      row &&
      stored &&
      title &&
      isWrappedCurrent(
        {
          computedAt: row.computedAt,
          year,
          complete: stored.unavailableSections.length === 0,
        },
        now,
      )
    ) {
      const { unavailableSections: _, ...payload } = stored;

      const response: UserWrappedResponse = {
        ...payload,
        ...share,
        title,
        titleShownInGame: row.titleShownInGame,
        computedAt: row.computedAt.toISOString(),
      };

      return response;
    }

    const computed = yield* compute(
      caller,
      year,
      row && stored ? sectionsSettledAfterYearEnd(stored, row.computedAt) : {},
    );

    const computedTitle = pickWrappedTitle(computed.payload);

    const payload: StoredUserWrapped = {
      ...computed.payload,
      unavailableSections: computed.unavailableSections,
    };

    yield* database
      .insert(userWrappedTable)
      .values({
        userId: caller.userId,
        year,
        payload,
        title: computedTitle,
        computedAt: now,
      })
      .onConflictDoUpdate({
        target: [userWrappedTable.userId, userWrappedTable.year],
        set: { payload, title: computedTitle, computedAt: now },
      });

    const response: UserWrappedResponse = {
      ...computed.payload,
      ...share,
      title: computedTitle,
      titleShownInGame: row?.titleShownInGame ?? false,
      computedAt: now.toISOString(),
    };

    return response;
  });

  const get = (caller: WrappedCaller, year: number) =>
    inFlight(`${caller.userId}:${year}`, read(caller, year));

  const toShare = (
    row: Pick<typeof userWrappedTable.$inferSelect, "style" | "shareToken">,
  ): UserWrappedShareResponse => ({
    style: decodeStyle(row.style),
    shareToken: row.shareToken,
  });

  return {
    get,
    title: Effect.fn("wrapped.title")(function* (
      caller: WrappedCaller,
      year: number,
    ) {
      const [row] = yield* database
        .select({ title: userWrappedTable.title })
        .from(userWrappedTable)
        .where(ownRow(caller, year));

      const response: UserWrappedTitleResponse = {
        title: row ? Option.getOrNull(decodeWrappedTitle(row.title)) : null,
      };

      return response;
    }),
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
  readonly title: WrappedTitle;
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
      ? Option.getOrUndefined(decodeShared(row.payload))
      : undefined;

    if (!row || !payload)
      return yield* new ResourceNotFoundError("Wrapped not found");

    const shared: SharedWrapped = {
      payload,
      title: Option.getOrElse(decodeWrappedTitle(row.title), () =>
        pickWrappedTitle(payload),
      ),
      style: decodeStyle(row.style),
      computedAt: row.computedAt,
    };

    return shared;
  });

export const toPublicWrapped = ({
  payload,
  title,
  style,
}: SharedWrapped): PublicWrappedResponse => ({
  year: payload.year,
  character: payload.character,
  loots: {
    ...payload.loots,
    topTaker: payload.loots.topTaker && {
      legends: payload.loots.topTaker.legends,
    },
    organizationLegendRank: payload.loots.organizationLegendRank && {
      members: payload.loots.organizationLegendRank.members,
      place: payload.loots.organizationLegendRank.place,
    },
  },
  roster: payload.roster,
  kills: {
    ...payload.kills,
    characters: payload.kills.characters.map(
      ({ world, name, icon, kills }) => ({ world, name, icon, kills }),
    ),
  },
  people: payload.people,
  pvp: payload.pvp && {
    ...payload.pvp,
    nemesis: payload.pvp.nemesis && { losses: payload.pvp.nemesis.losses },
    favouriteVictim: payload.pvp.favouriteVictim && {
      wins: payload.pvp.favouriteVictim.wins,
    },
    giantSlain: payload.pvp.giantSlain && {
      levelGap: payload.pvp.giantSlain.levelGap,
    },
  },
  online: payload.online,
  title,
  style,
});

export type UserWrappedOperations = ReturnType<
  typeof makeUserWrappedOperations
>;
