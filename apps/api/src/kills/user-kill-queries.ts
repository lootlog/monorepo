import { adapterOperation } from "@lootlog/instrumentation/operation";
import { makeUserKillAnalytics } from "./user-kill-analytics.js";
import type {
  UserKillAnalyticsQuery,
  UserKillActivityQuery,
} from "#src/contracts/kills/analytics-schemas";
import { resolveNpcKillPage, readNpcKillPage } from "./npc-kill-page.js";
import { and, desc, eq, sum } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  userKillCharacterTable,
  userKillTotalTable,
  userKillBucketTable,
} from "#src/database/drizzle/kill-statistics.schema";
import type { UserNpcKillsQuery as GetUserNpcKillsDto } from "#src/contracts/kills/schemas";
import { npcConditions } from "./kill-stats.repository.js";

import type { KillQueryCache } from "./kill-query-support.js";
import { killPeriodCondition } from "./kill-source.js";

export const makeUserKillQueries = (
  database: typeof ApiDatabase.Service,
  cache: KillQueryCache,
) => {
  const protect = adapterOperation("kills.drizzle");

  const getUserKillStats = (userId: string) =>
    protect(
      "kills.user-overview",
      database
        .select({
          world: userKillTotalTable.world,
          kills: sum(userKillTotalTable.kills).mapWith(Number),
        })
        .from(userKillTotalTable)
        .where(eq(userKillTotalTable.discordUserId, userId))
        .groupBy(userKillTotalTable.world)
        .orderBy(userKillTotalTable.world)
        .pipe(
          Effect.map((rows) => ({
            totalKills: rows.reduce(
              (total, row) => total + (row.kills ?? 0),
              0,
            ),
            worlds: rows.map((row) => row.world),
          })),
        ),
    );

  const getUserNpcKills = Effect.fn("kills.user-npcs")(function* (
    userId: string,
    query: GetUserNpcKillsDto,
  ) {
    const { limit, after, periodStart, npc, page } =
      yield* resolveNpcKillPage(query);

    const source = periodStart ? userKillBucketTable : userKillTotalTable;

    const condition = and(
      eq(source.discordUserId, userId),
      killPeriodCondition(source, periodStart),
      ...npcConditions(source, npc),
    );

    const { npcs, total } = yield* protect(
      "kills.user-npcs.query",
      readNpcKillPage(database, source, condition, {
        limit: limit + 1,
        after,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
      }),
    );

    return { ...page(npcs), total };
  });

  const getUserKillCharacters = (userId: string) =>
    protect(
      "kills.user-characters.query",
      database
        .select({
          characterId: userKillCharacterTable.characterId,
          world: userKillCharacterTable.world,
          name: userKillCharacterTable.name,
          level: userKillCharacterTable.level,
          profession: userKillCharacterTable.profession,
          icon: userKillCharacterTable.icon,
        })
        .from(userKillCharacterTable)
        .where(eq(userKillCharacterTable.discordUserId, userId))
        .orderBy(
          desc(userKillCharacterTable.lastKilledAt),
          userKillCharacterTable.world,
          userKillCharacterTable.characterId,
        )
        .pipe(
          Effect.map((characters) => ({
            characters,
          })),
        ),
    );

  const analytics = makeUserKillAnalytics(database, cache);

  return {
    getUserKillStats,
    getUserNpcKills,
    getUserKillCharacters,
    getUserKillAnalytics: (userId: string, query: UserKillAnalyticsQuery) =>
      protect(
        "kills.user-analytics",
        analytics.getUserKillAnalytics(userId, query),
      ),
    getUserKillActivity: (userId: string, query: UserKillActivityQuery) =>
      protect(
        "kills.user-activity",
        analytics.getUserKillActivity(userId, query),
      ),
  } as const;
};

export type UserKillQueries = ReturnType<typeof makeUserKillQueries>;
