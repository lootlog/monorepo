import { decodeKillAggregate } from "./kill-source.js";
import { DateTime, Effect, Schema } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  UserKillActivityResponse,
  UserKillAnalyticsResponse,
  type UserKillAnalyticsQuery,
  type UserKillActivityQuery,
} from "#src/contracts/kills/analytics-schemas";
import {
  buildKillQueryCacheKey,
  type KillQueryCache,
} from "./kill-query-support.js";
import {
  getKillAnalyticsRange,
  userKillAnalyticsSql,
  type KillAnalyticsRange,
  type UserKillAnalyticsScope,
} from "./user-kill-analytics-query.js";
import { maxBy } from "es-toolkit";
import {
  createKillHeatmap,
  addStatsDays,
  toStatsDate,
} from "./kill-stats-period.js";

const RawDaily = Schema.Struct({
  date: Schema.String,
  world: Schema.String,
  kills: Schema.Finite,
});

const RawBase = Schema.Struct({
  allTimeKills: Schema.Finite,
  timedKills: Schema.Finite,
  firstBucketAt: Schema.NullOr(Schema.String),
  trackedSince: Schema.NullOr(Schema.String),
  daily: Schema.Array(RawDaily),
});

const RawNpc = Schema.Struct({
  world: Schema.String,
  npcId: Schema.Finite,
  npcName: Schema.String,
  npcType: Schema.String,
  npcLvl: Schema.Finite,
  npcProf: Schema.NullOr(Schema.String),
  npcIcon: Schema.NullOr(Schema.String),
  totalKills: Schema.Finite,
  previousKills: Schema.Finite,
  comparisonKills: Schema.Finite,
});

const RawAnalytics = Schema.Struct({
  ...RawBase.fields,
  hourlyWeekday: Schema.Array(
    Schema.Struct({
      weekday: Schema.Finite,
      hour: Schema.Finite,
      kills: Schema.Finite,
    }),
  ),
  types: Schema.Array(
    Schema.Struct({
      npcType: Schema.String,
      totalKills: Schema.Finite,
    }),
  ),
  npcs: Schema.Array(RawNpc),
  worldComparisons: Schema.Array(
    Schema.Struct({
      totalKills: Schema.Finite,
      world: Schema.String,
      comparisonKills: Schema.Finite,
      previousKills: Schema.Finite,
    }),
  ),
});

const decodeAnalytics = decodeKillAggregate(RawAnalytics);

const decodeActivity = decodeKillAggregate(RawBase);

type DailyPoint = UserKillActivityResponse["daily"][number];

const percentChange = (current: number, previous: number) =>
  previous === 0 ? null : ((current - previous) / previous) * 100;

export const buildKillActivity = (
  raw: typeof RawBase.Type,
  range: KillAnalyticsRange,
  scope: UserKillAnalyticsScope = {},
) => {
  const untimedKills = Math.max(0, raw.allTimeKills - raw.timedKills);

  const historyStart = scope.characterId
    ? raw.trackedSince
    : untimedKills > 0
      ? raw.firstBucketAt
      : undefined;

  const firstDate =
    historyStart === undefined || historyStart === null
      ? historyStart
      : toStatsDate(historyStart);

  const byDate = new Map<string, number>();
  const worldsByDate = new Map<string, Set<string>>();

  for (const row of raw.daily) {
    byDate.set(row.date, (byDate.get(row.date) ?? 0) + row.kills);

    if (row.kills > 0) {
      const worlds = worldsByDate.get(row.date) ?? new Set<string>();
      worlds.add(row.world);
      worldsByDate.set(row.date, worlds);
    }
  }

  const daily = Array.from({ length: range.days }, (_, index) => {
    const date = addStatsDays(range.startDate, index);

    const unknown =
      firstDate !== undefined && (firstDate === null || date < firstDate);

    return {
      date,
      kills: unknown ? null : (byDate.get(date) ?? 0),
      worlds: [...(worldsByDate.get(date) ?? [])].sort(),
      partial: unknown || date === range.endDate || date === firstDate,
    };
  });

  const coverage: UserKillAnalyticsResponse["meta"]["coverage"] =
    scope.characterId
      ? firstDate === null || firstDate === undefined
        ? "unavailable"
        : firstDate > range.startDate
          ? "partial"
          : "complete"
      : raw.timedKills === 0 && raw.allTimeKills > 0
        ? "unavailable"
        : raw.allTimeKills !== raw.timedKills
          ? "partial"
          : "complete";

  return {
    meta: {
      characterId: scope.characterId ?? null,
      trackedSince: historyStart ?? null,
      endDate: range.endDate,
      coverage,
    },
    daily,
  };
};

const killStreaks = (daily: ReadonlyArray<DailyPoint>) => {
  let longestStreak = 0,
    streak = 0;

  for (const day of daily) {
    streak = (day.kills ?? 0) > 0 ? streak + 1 : 0;
    longestStreak = Math.max(streak, longestStreak);
  }

  let currentStreak = 0;
  let index = daily.length - 1;

  if ((daily[index]?.kills ?? 0) === 0) index--;

  for (; index >= 0 && (daily[index]?.kills ?? 0) > 0; index--) currentStreak++;

  return { currentStreak, longestStreak };
};

export const buildKillAnalytics = (
  raw: typeof RawAnalytics.Type,
  range: KillAnalyticsRange,
  scope: UserKillAnalyticsScope = {},
): UserKillAnalyticsResponse => {
  const activity = buildKillActivity(raw, range, scope);
  const { daily } = activity;
  const { currentStreak, longestStreak } = killStreaks(daily);
  const totalKills = daily.reduce((total, day) => total + (day.kills ?? 0), 0);
  const activeDays = daily.filter((day) => (day.kills ?? 0) > 0).length;
  const bestDay = maxBy(daily, (point) => point.kills ?? 0);

  const { cells: hourlyWeekday, add } = createKillHeatmap();

  for (const { weekday, hour, kills } of raw.hourlyWeekday)
    add(weekday, hour, kills);

  const comparison = (current: number, previous: number) => ({
    deltaKills: current - previous,
    deltaPercent: percentChange(current, previous),
  });

  let current = 0;
  let previous = 0;

  const worlds = raw.worldComparisons
    .map(({ world, totalKills: kills, comparisonKills, previousKills }) => {
      current += comparisonKills;
      previous += previousKills;

      return {
        world,
        totalKills: kills,
        ...comparison(comparisonKills, previousKills),
        share: totalKills ? (kills / totalKills) * 100 : 0,
      };
    })
    .sort(
      (a, b) => b.totalKills - a.totalKills || a.world.localeCompare(b.world),
    );

  return {
    meta: activity.meta,
    daily: daily.map(({ date, kills, partial }) => ({ date, kills, partial })),
    overview: {
      totalKills,
      averagePerDay: activeDays ? totalKills / activeDays : null,
      currentStreak,
      longestStreak,
    },
    comparison: comparison(current, previous),
    records: {
      bestDay: bestDay?.kills
        ? { startDate: bestDay.date, kills: bestDay.kills }
        : null,
    },
    hourlyWeekday,
    types: raw.types,
    npcs: raw.npcs.map(({ comparisonKills, previousKills, ...npc }) => ({
      ...npc,
      ...comparison(comparisonKills, previousKills),
    })),
    worlds,
  };
};

export const makeUserKillAnalytics = (
  database: typeof ApiDatabase.Service,
  cache: KillQueryCache,
) => {
  const getUserKillAnalytics = Effect.fn("kills.user-analytics")(function* (
    userId: string,
    query: UserKillAnalyticsQuery,
  ) {
    const range = getKillAnalyticsRange(yield* DateTime.now, query.days ?? 30);

    const load = Effect.gen(function* () {
      const rows = yield* database.execute(
        userKillAnalyticsSql(userId, query, range, false),
      );

      const payload = yield* decodeAnalytics(rows);

      return buildKillAnalytics(payload, range, query);
    });

    return yield* cache.getOrSet(
      buildKillQueryCacheKey("user-analytics", userId, {
        ...query,
        days: range.days,
        through: range.through,
      }),
      UserKillAnalyticsResponse,
      load,
      30,
      [`kill-stats:user:${userId}`],
    );
  });

  const getUserKillActivity = Effect.fn("kills.user-activity")(function* (
    userId: string,
    query: UserKillActivityQuery,
  ) {
    const range = getKillAnalyticsRange(yield* DateTime.now, 112);

    const load = Effect.gen(function* () {
      const rows = yield* database.execute(
        userKillAnalyticsSql(userId, query, range, true),
      );

      const payload = yield* decodeActivity(rows);

      return { daily: buildKillActivity(payload, range, query).daily };
    });

    return yield* cache.getOrSet(
      buildKillQueryCacheKey("user-activity", userId, {
        ...query,
        through: range.through,
      }),
      UserKillActivityResponse,
      load,
      30,
      [`kill-stats:user:${userId}`],
    );
  });

  return { getUserKillAnalytics, getUserKillActivity };
};
