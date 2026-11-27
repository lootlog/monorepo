import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import type { WrappedOnline, WrappedPvp } from "@lootlog/schema/wrapped";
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
import {
  buildUserWrappedKillQueries,
  buildUserWrappedOwnCharacterQuery,
  buildUserWrappedTeammatesQuery,
  buildWrappedLegendsQuery,
  buildWrappedLootHoursQuery,
  lootsWithIds,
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

type WrappedYearRange = {
  readonly start: string;
  readonly end: string;
};

export interface WrappedSections {
  readonly pvp: (
    userId: string,
    range: WrappedYearRange,
  ) => Effect.Effect<WrappedPvp | null>;
  readonly online: (
    userId: string,
    range: WrappedYearRange,
  ) => Effect.Effect<WrappedOnline | null>;
}

export const wrappedYearStart = (year: number) =>
  DateTime.makeZonedUnsafe(`${year}-01-01`, {
    timeZone: MARGONEM_TIME_ZONE,
    adjustForTimeZone: true,
  });

export const makeUserWrappedCompute = (
  database: typeof ApiDatabase.Service,
  sections: WrappedSections,
) => {
  const readLoots = Effect.fnUntraced(function* (
    lootIds: readonly number[],
    ownAccountIds: readonly number[],
  ) {
    const [hours, legends] = yield* Effect.all(
      [
        runLootStatsQuery(
          "wrapped.user-loot-hours",
          buildWrappedLootHoursQuery(database, lootsWithIds(lootIds)),
        ),
        runLootStatsQuery(
          "wrapped.user-legends",
          buildWrappedLegendsQuery(database, lootsWithIds(lootIds)),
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
  ) {
    const { discordId } = caller;
    const scopes = yield* loadUserLootScopes(database, discordId);

    const range = {
      start: DateTime.formatIso(wrappedYearStart(year)),
      end: DateTime.formatIso(wrappedYearStart(year + 1)),
    };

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
      ...range,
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
          sections.pvp(caller.userId, range),
          sections.online(caller.userId, range),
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
      pvp,
      online,
    };

    return payload;
  });
};

export type UserWrappedCompute = ReturnType<typeof makeUserWrappedCompute>;
