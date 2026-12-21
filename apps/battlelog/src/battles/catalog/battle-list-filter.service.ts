import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { firstBattleIdAt, lastBattleIdAt } from "#src/battles/battle-id";
import { warriorExists } from "#src/battles/battle-warrior-query";
import {
  and,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  lte,
  ne,
  notInArray,
  or,
} from "drizzle-orm";
import { EmptyFilter } from "drizzle-orm/relations";
import { Effect } from "effect";
import type { BattleListQuery } from "#src/battles/catalog/query-battles";
import type { DrizzleDatabase } from "#src/database/database";
import { type battles, battleWarriorFilters } from "#src/database/schema";

type BattleListFilterDatabase = {
  query: {
    userCharacters: Pick<
      DrizzleDatabase["query"]["userCharacters"],
      "findMany"
    >;
  };
};

const MIN_WARRIOR_LEVEL = 1;

const MAX_WARRIOR_LEVEL = 500;

const resultFilter = (
  table: typeof battles,
  result: BattleListQuery["result"],
  characterIds: readonly string[],
) => {
  const teamResult = (
    team: typeof table.winningTeam | typeof table.losingTeam,
  ) =>
    and(
      inArray(team, [1, 2]),
      eq(table.hasFlee, false),
      warriorExists(
        table,
        inArray(battleWarriorFilters.originalId, characterIds),
        eq(battleWarriorFilters.team, team),
      ),
    );

  return or(
    result?.includes("won") ? teamResult(table.winningTeam) : undefined,
    result?.includes("lost") ? teamResult(table.losingTeam) : undefined,
    result?.includes("flee") ? eq(table.hasFlee, true) : undefined,
  );
};

export const makeBattleListFilter = (drizzle: BattleListFilterDatabase) => {
  const buildFilterConditions = Effect.fnUntraced(
    function* (query: BattleListQuery, userId: string) {
      let characterIds: readonly string[] = query.characterId ?? [];

      if (query.result?.length && !characterIds.length) {
        const characters = yield* drizzle.query.userCharacters.findMany({
          where: { userId, world: query.world || EmptyFilter },
          columns: { characterId: true },
        });

        characterIds = characters.map((character) => character.characterId);
      }

      const minLevel =
        query.minLevel !== undefined && query.minLevel > MIN_WARRIOR_LEVEL
          ? query.minLevel
          : undefined;

      const maxLevel =
        query.maxLevel !== undefined && query.maxLevel < MAX_WARRIOR_LEVEL
          ? query.maxLevel
          : undefined;

      const solo = query.type?.includes("solo");
      const group = query.type?.includes("group");

      return (table: typeof battles) => {
        const filters = and(
          query.world ? eq(table.world, query.world) : undefined,
          query.public !== undefined
            ? eq(table.public, query.public)
            : undefined,
          characterIds.length
            ? inArray(table.characterId, characterIds)
            : undefined,
          solo === group
            ? undefined
            : solo
              ? eq(table.type, "1v1")
              : ne(table.type, "1v1"),
          resultFilter(table, query.result, characterIds),
          query.ph
            ? warriorExists(
                table,
                gt(battleWarriorFilters.ph, 0),
                characterIds.length
                  ? inArray(battleWarriorFilters.originalId, characterIds)
                  : undefined,
              )
            : undefined,
          query.matchmaking !== undefined
            ? eq(table.matchmaking, query.matchmaking)
            : undefined,
          query.startDate
            ? gte(table.id, firstBattleIdAt(new Date(query.startDate)))
            : undefined,
          query.endDate
            ? lte(table.id, lastBattleIdAt(new Date(query.endDate)))
            : undefined,
          query.search
            ? warriorExists(
                table,
                ilike(battleWarriorFilters.name, `%${query.search}%`),
              )
            : undefined,
          minLevel !== undefined || maxLevel !== undefined
            ? warriorExists(
                table,
                minLevel !== undefined
                  ? gte(battleWarriorFilters.lvl, minLevel)
                  : undefined,
                maxLevel !== undefined
                  ? lte(battleWarriorFilters.lvl, maxLevel)
                  : undefined,
                characterIds.length
                  ? notInArray(battleWarriorFilters.originalId, [
                      ...characterIds,
                    ])
                  : undefined,
              )
            : undefined,
        );

        const owner = eq(table.userId, userId);

        return and(owner, filters) ?? owner;
      };
    },
    withAdapterSpan("BattleListFilter_build", "drizzle"),
  );

  return { buildFilterConditions };
};

export type BattleListFilter = ReturnType<typeof makeBattleListFilter>;
