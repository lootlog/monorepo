import { filterAndSortHeadToHeadRecords } from "./head-to-head-calculator.service.js";
import { Effect, Schema } from "effect";
import type {
  AbyssSeasonsQuery,
  BattleStatisticsQuery,
  HeadToHeadQuery,
  PlayerVsPlayerQuery,
} from "#src/battles/analytics/query-battle-statistics";
import { stableJsonCacheKey } from "@lootlog/schema/stable-json";
import {
  BattleStatisticsResponseSchemas as responses,
  emptyBattleRecords,
} from "#src/battles/analytics/battle-statistics-response";
import type { BattleAnalyticsCache } from "#src/battles/analytics/battle-analytics-cache.service";
import { battleAnalyticsPaging as paging } from "#src/battles/analytics/battle-analytics-paging.service";
import type { BattleAnalyticsQuery } from "#src/battles/analytics/battle-analytics-query.service";

import type { BattleReadBudget } from "#src/database/battle-read-budget";
import type { BattleAnalyticsRead } from "./battle-analytics-read.service.js";

const analyticsDecoders = {
  headToHead: Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.mutable(responses.headToHead)),
  ),
  combatProfile: Schema.decodeUnknownSync(
    Schema.fromJsonString(responses.combatProfile),
  ),
  records: Schema.decodeUnknownSync(Schema.fromJsonString(responses.records)),
  phGrowth: Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Array(responses.phGrowth)),
  ),
  professionWinRate: Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Array(responses.professionWinRate)),
  ),
  ratingGrowth: Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Array(responses.ratingGrowth)),
  ),
} as const;

export const makeBattleAnalytics = (
  reads: BattleAnalyticsRead,
  cache: BattleAnalyticsCache,
  queryModule: BattleAnalyticsQuery,
  read: BattleReadBudget,
  history?: { read: BattleReadBudget; lockTtlSeconds: number },
) => {
  const getCached = <T>(
    userId: string,
    metric: string,
    filters: Pick<BattleStatisticsQuery, "characterId" | "world">,
    decode: (value: string) => T,
    load: (characterIds: string[]) => Effect.Effect<T, unknown>,
    budget?: typeof history,
  ) =>
    cache.getOrSetJson(
      userId,
      `metrics:${metric}:${stableJsonCacheKey(filters)}`,
      () =>
        queryModule
          .getCharacterIds(userId, filters)
          .pipe(Effect.flatMap(load), budget?.read ?? read),
      decode,
      budget?.lockTtlSeconds,
    );

  const statistic =
    <T>(
      name: string,
      decode: (value: string) => T,
      empty: () => T,
      load: (
        userId: string,
        query: BattleStatisticsQuery,
        characterIds: string[],
      ) => Effect.Effect<T, unknown>,
      budget?: typeof history,
    ) =>
    (query: BattleStatisticsQuery, userId: string) =>
      getCached(
        userId,
        name,
        query,
        decode,
        (ids) =>
          ids.length ? load(userId, query, ids) : Effect.succeed(empty()),
        budget,
      );

  const getAbyssSeasons = (query: AbyssSeasonsQuery, userId: string) =>
    queryModule.getCharacterIds(userId, query).pipe(
      Effect.flatMap((ids) => reads.getSeasons(userId, ids)),
      read,
    );

  const getHeadToHead = Effect.fnUntraced(function* (
    query: HeadToHeadQuery,
    userId: string,
    includeRating = query.matchmaking ?? false,
  ) {
    const records = yield* getCached(
      userId,
      "head-to-head",
      statisticFilters(query),
      analyticsDecoders.headToHead,
      (ids) =>
        ids.length
          ? reads.getHeadToHead(userId, query, ids)
          : Effect.succeed([]),
      history,
    );

    const page = paging.paginate(
      filterAndSortHeadToHeadRecords(records, query),
      query,
    );

    if (!includeRating) {
      page.records = page.records.map(
        ({ totalRatingDelta: _delta, avgRatingDelta: _average, ...record }) =>
          record,
      );
    }

    return page;
  });

  const getPlayerVsPlayerBattles = (
    query: PlayerVsPlayerQuery,
    userId: string,
  ) =>
    queryModule.getCharacterIds(userId, query).pipe(
      Effect.flatMap((ids) =>
        ids.length
          ? reads.getPlayerVsPlayerPage(userId, query, ids)
          : Effect.succeed({
              battles: [],
              pagination: paging.getPage(0, query).pagination,
            }),
      ),
      read,
    );

  const ratingGrowth = statistic(
    "rating-growth-by-day",
    analyticsDecoders.ratingGrowth,
    () => [],
    reads.getRatingGrowth,
  );

  return {
    calculateProfessionWinRate: statistic(
      "profession-win-rate",
      analyticsDecoders.professionWinRate,
      () => [],
      queryModule.getProfessionWinRate,
      history,
    ),
    getAbyssSeasons,
    getBattleRecords: statistic(
      "records",
      analyticsDecoders.records,
      emptyBattleRecords,
      reads.getBattleRecords,
    ),
    getCombatProfile: (query: BattleStatisticsQuery, userId: string) =>
      getCached(
        userId,
        "combat-profile",
        query,
        analyticsDecoders.combatProfile,
        (ids) => reads.getCombatProfile(userId, query, ids),
        history,
      ),
    getHeadToHead,
    getPhGrowthTimeSeries: statistic(
      "ph-growth-by-day",
      analyticsDecoders.phGrowth,
      () => [],
      reads.getPhGrowth,
    ),
    getPlayerVsPlayerBattles,
    getRatingGrowthTimeSeries: (query: BattleStatisticsQuery, userId: string) =>
      ratingGrowth({ ...query, matchmaking: true }, userId),
    invalidateAnalyticsCache: cache.invalidateUserAnalytics,
  };
};

export type BattleAnalytics = ReturnType<typeof makeBattleAnalytics>;

const statisticFilters = (query: HeadToHeadQuery) => {
  const {
    cursor: _cursor,
    size: _size,
    includeTotal: _includeTotal,
    sortBy: _sortBy,
    sortOrder: _sortOrder,
    minBattles: _minBattles,
    search: _search,
    ...filters
  } = query;

  return filters;
};
