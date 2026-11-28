import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import type {
  WrappedOnline,
  WrappedPvp,
  WrappedYearRange,
} from "@lootlog/schema/wrapped";
import { eq } from "drizzle-orm";
import { DateTime, Effect } from "effect";
import type { UserWrappedPayload } from "#src/contracts/loots/wrapped-schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import {
  buildUserLootIdsQuery,
  runLootStatsQuery,
} from "#src/loots/query/loot-stats-query";
import {
  buildUserLootRecordCondition,
  loadUserLootScopes,
  userLootScopeAccess,
} from "#src/loots/query/user-loot-scopes";
import { inIntArray } from "#src/shared/sql-array";
import {
  buildUserWrappedKillQueries,
  buildUserWrappedOwnCharacterQuery,
  buildUserWrappedTeammatesQuery,
  buildWrappedLegendsQuery,
  buildWrappedLootHoursQuery,
  type LootSelection,
} from "./user-wrapped-query.js";
import {
  summarizeKillHours,
  summarizeKillNpcs,
  summarizeLegends,
  summarizeLootHours,
  summarizeTeammates,
} from "./user-wrapped-stats.js";

export type WrappedCaller = {
  readonly discordId: string;
  readonly userId: string;
};

export const WRAPPED_SECTIONS = ["pvp", "online"] as const;

export type WrappedSectionName = (typeof WRAPPED_SECTIONS)[number];

export type WrappedSection<A> =
  | { readonly answered: true; readonly value: A | null }
  | { readonly answered: false };

export interface WrappedSections {
  readonly pvp: (
    userId: string,
    range: WrappedYearRange,
  ) => Effect.Effect<WrappedSection<WrappedPvp>>;
  readonly online: (
    userId: string,
    range: WrappedYearRange,
  ) => Effect.Effect<WrappedSection<WrappedOnline>>;
}

export interface SettledWrappedSections {
  pvp?: WrappedPvp | null;
  online?: WrappedOnline | null;
}

export interface ComputedUserWrapped {
  readonly payload: UserWrappedPayload;
  readonly unavailableSections: ReadonlyArray<WrappedSectionName>;
}

export const wrappedYearStart = (year: number) =>
  DateTime.makeZonedUnsafe(`${year}-01-01`, {
    timeZone: MARGONEM_TIME_ZONE,
    adjustForTimeZone: true,
  });

export const wrappedYearRange = (year: number): WrappedYearRange => ({
  start: DateTime.formatIso(wrappedYearStart(year)),
  end: DateTime.formatIso(wrappedYearStart(year + 1)),
});

export const hasWrappedYearStarted = (year: number, now: Date) =>
  now.getTime() >= DateTime.toEpochMillis(wrappedYearStart(year));

export const requireStartedWrappedYear = (year: number) =>
  Effect.flatMap(DateTime.nowAsDate, (now) =>
    hasWrappedYearStarted(year, now)
      ? Effect.void
      : Effect.fail(new ResourceNotFoundError("Wrapped not found")),
  );

const settled = <A>(value: A | null): WrappedSection<A> => ({
  answered: true,
  value,
});

export const makeUserWrappedCompute = (
  database: typeof ApiDatabase.Service,
  sections: WrappedSections,
) => {
  const readLoots = Effect.fnUntraced(function* (
    lootIds: readonly number[],
    ownAccountIds: readonly number[],
  ) {
    const selected: LootSelection = (lootId) => inIntArray(lootId, lootIds);

    const [hours, legends] = yield* Effect.all(
      [
        runLootStatsQuery(
          "wrapped.user-loot-hours",
          buildWrappedLootHoursQuery(database, selected),
        ),
        runLootStatsQuery(
          "wrapped.user-legends",
          buildWrappedLegendsQuery(database, selected),
        ),
      ] as const,
      { concurrency: "unbounded" },
    );

    const teammates = yield* runLootStatsQuery(
      "wrapped.user-teammates",
      buildUserWrappedTeammatesQuery(database, {
        lootIds,
        legendLootIds: [...new Set(legends.map((legend) => legend.lootId))],
        ownAccountIds,
      }),
    );

    const [character] = yield* runLootStatsQuery(
      "wrapped.user-own-character",
      buildUserWrappedOwnCharacterQuery(database, { lootIds, ownAccountIds }),
    );

    return { hours, legends, teammates, character };
  });

  return Effect.fn("wrapped.compute")(function* (
    caller: WrappedCaller,
    year: number,
    settledSections: SettledWrappedSections,
  ) {
    const { discordId } = caller;
    const scopes = yield* loadUserLootScopes(database, discordId);
    const range = wrappedYearRange(year);

    const characters = yield* database
      .select({ accountId: userCharactersLootlogSettingsTable.accountId })
      .from(userCharactersLootlogSettingsTable)
      .where(eq(userCharactersLootlogSettingsTable.userId, discordId));

    const ownAccountIds = [
      ...new Set(
        characters
          .map((character) => Number(character.accountId))
          .filter(Number.isSafeInteger),
      ),
    ];

    const lootIds = scopes.some((scope) =>
      userLootScopeAccess(scope, discordId),
    )
      ? (yield* runLootStatsQuery(
          "wrapped.user-loots",
          buildUserLootIdsQuery(database, {
            discordId,
            ...range,
            visibleRecord: buildUserLootRecordCondition(scopes, discordId),
          }),
        )).map(({ lootId }) => lootId)
      : [];

    const killQueries = buildUserWrappedKillQueries(database, {
      discordId,
      range,
    });

    const [loots, killNpcs, killHours, killCharacters, pvp, online] =
      yield* Effect.all(
        [
          lootIds.length
            ? readLoots(lootIds, ownAccountIds)
            : Effect.succeed({
                hours: [],
                legends: [],
                teammates: [],
                character: undefined,
              }),
          runLootStatsQuery("wrapped.user-kill-npcs", killQueries.npcs),
          runLootStatsQuery("wrapped.user-kill-hours", killQueries.hours),
          runLootStatsQuery(
            "wrapped.user-kill-characters",
            killQueries.characters,
          ),
          settledSections.pvp === undefined
            ? sections.pvp(caller.userId, range)
            : Effect.succeed(settled(settledSections.pvp)),
          settledSections.online === undefined
            ? sections.online(caller.userId, range)
            : Effect.succeed(settled(settledSections.online)),
        ] as const,
        { concurrency: "unbounded" },
      );

    const characterKills = killCharacters.toSorted(
      (left, right) => right.kills - left.kills,
    );

    const mainCharacter = characterKills.find(
      (character) => character.name !== null,
    );

    const payload: UserWrappedPayload = {
      year,
      character: mainCharacter?.name
        ? {
            name: mainCharacter.name,
            icon: mainCharacter.icon,
            world: mainCharacter.world,
          }
        : (loots.character ?? null),
      loots: {
        ...summarizeLootHours(loots.hours),
        ...summarizeLegends(loots.legends, new Set(ownAccountIds)),
      },
      kills: {
        ...summarizeKillHours(killHours),
        ...summarizeKillNpcs(killNpcs, loots.legends),
        characters: characterKills,
      },
      people: summarizeTeammates(loots.teammates),
      pvp: pvp.answered ? pvp.value : null,
      online: online.answered ? online.value : null,
    };

    const computed: ComputedUserWrapped = {
      payload,
      unavailableSections: WRAPPED_SECTIONS.filter(
        (section) => !{ pvp, online }[section].answered,
      ),
    };

    return computed;
  });
};

export type UserWrappedCompute = ReturnType<typeof makeUserWrappedCompute>;
