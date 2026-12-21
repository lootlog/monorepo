import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { warriorExists } from "#src/battles/battle-warrior-query";
import { firstBattleIdAt, lastBattleIdAt } from "#src/battles/battle-id";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import {
  and,
  asc,
  eq,
  gt,
  gte,
  inArray,
  lte,
  ne,
  notInArray,
  sql,
  desc,
  type SQLWrapper,
} from "drizzle-orm";
import { EmptyFilter } from "drizzle-orm/relations";
import { Effect } from "effect";
import type { BattleStatisticsQuery } from "./query-battle-statistics.js";
import type { DrizzleDatabase } from "#src/database/database";
import {
  battleWarriorFilters,
  battleWarriors,
  battles,
} from "#src/database/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

const periodDays = new Map<string, number>([
  ["24h", 1],
  ["3d", 3],
  ["7d", 7],
  ["14d", 14],
  ["30d", 30],
  ["90d", 90],
  ["180d", 180],
]);

export const wonBy = (user: { team: SQLWrapper }) =>
  sql<boolean>`not ${battles.hasFlee} and ${user.team} = ${battles.winningTeam}`;

export const lostBy = (user: { team: SQLWrapper }) =>
  sql<boolean>`not ${battles.hasFlee} and ${user.team} <> ${battles.winningTeam} and ${user.team} = ${battles.losingTeam}`;

type BattleAnalyticsQueryDatabase = Pick<DrizzleDatabase, "select"> & {
  query: {
    userCharacters: Pick<
      DrizzleDatabase["query"]["userCharacters"],
      "findFirst" | "findMany"
    >;
  };
};

export const makeBattleAnalyticsQuery = (
  drizzle: BattleAnalyticsQueryDatabase,
) => {
  const getCharacterIds = Effect.fnUntraced(
    function* (
      userId: string,
      query: { characterId?: string | undefined; world?: string | undefined },
    ) {
      if (query.characterId) {
        const userCharacter = yield* drizzle.query.userCharacters.findFirst({
          columns: { characterId: true },
          where: {
            userId,
            characterId: query.characterId,
            world: query.world || EmptyFilter,
          },
        });

        if (!userCharacter)
          return yield* new ResourceNotFoundError(
            `Character ${query.characterId} not found for user`,
          );

        return [query.characterId];
      }

      const userChars = yield* drizzle.query.userCharacters.findMany({
        where: {
          userId,
          world: query.world || EmptyFilter,
        },
        columns: { characterId: true },
      });

      return userChars.map((character) => character.characterId);
    },
    withAdapterSpan("BattleAnalyticsQuery_getCharacterIds", "drizzle"),
  );

  const historyWhere = (
    userId: string,
    query: Partial<BattleStatisticsQuery>,
    characterIds: string[],
    ph = query.ph,
  ) => {
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    const days =
      !endDate && query.period ? periodDays.get(query.period) : undefined;

    const startDate = query.startDate
      ? new Date(query.startDate)
      : days
        ? new Date(Date.now() - days * DAY_MS)
        : undefined;

    return and(
      eq(battles.userId, userId),
      query.world ? eq(battles.world, query.world) : undefined,
      startDate ? gte(battles.id, firstBattleIdAt(startDate)) : undefined,
      endDate ? lte(battles.id, lastBattleIdAt(endDate)) : undefined,
      query.matchmaking !== undefined
        ? eq(battles.matchmaking, query.matchmaking)
        : undefined,
      ph
        ? warriorExists(
            battles,
            inArray(battleWarriorFilters.originalId, characterIds),
            gt(battleWarriorFilters.ph, 0),
          )
        : undefined,
    );
  };

  const participants = and(
    eq(battleWarriorFilters.userId, battles.userId),
    eq(battleWarriorFilters.battleId, battles.id),
  );

  const selectedUser = (characterIds: string[]) =>
    drizzle
      .select({
        originalId: battleWarriorFilters.originalId,
        team: battleWarriorFilters.team,
        ph: battleWarriorFilters.ph,
        lvl: battleWarriorFilters.lvl,
      })
      .from(battleWarriorFilters)
      .where(
        and(
          participants,
          inArray(battleWarriorFilters.originalId, characterIds),
        ),
      )
      .orderBy(
        desc(eq(battleWarriorFilters.originalId, battles.characterId)),
        asc(battleWarriorFilters.originalId),
      )
      .limit(1)
      .as("analytics_user");

  const source = (
    userId: string,
    query: Partial<BattleStatisticsQuery>,
    characterIds: string[],
    options: {
      hasFlee?: boolean | undefined;
      ph?: boolean | undefined;
      allTypes?: boolean | undefined;
      opponentId?: string | undefined;
      excludeBattleId?: string | undefined;
    } = {},
  ) => {
    const user = selectedUser(characterIds);

    const opponent = drizzle
      .select({
        battleId: battleWarriorFilters.battleId,
        originalId: battleWarriorFilters.originalId,
        name: battleWarriorFilters.name,
        lvl: battleWarriorFilters.lvl,
      })
      .from(battleWarriorFilters)
      .where(
        and(
          participants,
          notInArray(battleWarriorFilters.originalId, characterIds),
          options.opponentId === undefined
            ? undefined
            : eq(battleWarriorFilters.originalId, options.opponentId),
        ),
      )
      .orderBy(asc(battleWarriorFilters.originalId))
      .limit(1)
      .as("analytics_opponent");

    const where = and(
      historyWhere(userId, query, characterIds, options.ph),
      options.allTypes ? undefined : eq(battles.type, "1v1"),
      options.allTypes
        ? undefined
        : sql`${battles.unfinished} is distinct from true`,
      options.hasFlee !== undefined
        ? eq(battles.hasFlee, options.hasFlee)
        : undefined,
      query.minLevel === undefined
        ? undefined
        : gte(opponent.lvl, query.minLevel),
      query.maxLevel === undefined
        ? undefined
        : lte(opponent.lvl, query.maxLevel),
      options.excludeBattleId === undefined
        ? undefined
        : ne(battles.id, options.excludeBattleId),
    );

    return { user, opponent, where };
  };

  const getProfessionWinRate = Effect.fnUntraced(function* (
    userId: string,
    query: Partial<BattleStatisticsQuery>,
    characterIds: string[],
  ) {
    const { user, opponent, where } = source(userId, query, characterIds, {
      hasFlee: false,
    });

    const wins =
      sql<number>`count(*) filter (where ${user.team} = ${battles.winningTeam})`.mapWith(
        Number,
      );

    const losses =
      sql<number>`count(*) filter (where ${user.team} <> ${battles.winningTeam} and ${user.team} = ${battles.losingTeam})`.mapWith(
        Number,
      );

    const rows = yield* drizzle
      .select({ prof: battleWarriors.prof, wins, losses })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .innerJoinLateral(opponent, sql`true`)
      .innerJoin(
        battleWarriors,
        and(
          eq(battleWarriors.battleId, battles.id),
          eq(battleWarriors.originalId, opponent.originalId),
        ),
      )
      .where(where)
      .groupBy(battleWarriors.prof)
      .orderBy(desc(sql`${wins} + ${losses}`));

    return rows.map(({ prof, wins, losses }) => {
      const totalBattles = wins + losses;

      return {
        prof,
        wins,
        losses,
        totalBattles,
        winRate:
          totalBattles > 0
            ? Math.round((wins / totalBattles) * 10000) / 100
            : 0,
      };
    });
  });

  return {
    getProfessionWinRate,
    source,
    historyWhere,
    selectedUser,
    getCharacterIds,
  };
};

export type BattleAnalyticsQuery = ReturnType<typeof makeBattleAnalyticsQuery>;
