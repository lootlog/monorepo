import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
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
import { addStatsDays, toStatsDate } from "./kill-stats-period.js";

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
  deltaKills: Schema.Finite,
});

const RawAnalytics = Schema.Struct({
  ...RawBase.fields,
  currentKills: Schema.Finite,
  previousKills: Schema.Finite,
  uniqueNpcs: Schema.Finite,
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
      uniqueNpcs: Schema.Finite,
    }),
  ),
  npcs: Schema.Array(RawNpc),
  worldComparisons: Schema.Array(
    Schema.Struct({
      world: Schema.String,
      comparisonKills: Schema.Finite,
      previousKills: Schema.Finite,
    }),
  ),
});

type DailyPoint = UserKillActivityResponse["daily"][number];

const percentChange = (current: number, previous: number) =>
  previous === 0 ? null : ((current - previous) / previous) * 100;

export const buildKillActivity = (
  raw: typeof RawBase.Type,
  range: KillAnalyticsRange,
  scope: UserKillAnalyticsScope = {},
): UserKillActivityResponse => {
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

  const coverage = scope.characterId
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
      timezone: MARGONEM_TIME_ZONE,
      generatedAt: range.generatedAt,
      days: range.days,
      world: scope.world ?? null,
      characterId: scope.characterId ?? null,
      trackedSince: raw.trackedSince,
      startDate: range.startDate,
      endDate: range.endDate,
      firstBucketAt: raw.firstBucketAt,
      coverage,
      allTimeKills: raw.allTimeKills,
      timedKills: raw.timedKills,
      untimedKills,
      includesCurrentHour: true,
    },
    daily,
  };
};

type PeriodRecord = {
  startDate: string;
  endDate: string;
  kills: number;
  partial: boolean;
};

const periodRecords = (
  daily: ReadonlyArray<DailyPoint>,
  unit: "week" | "month",
) => {
  const periods: PeriodRecord[] = [];

  for (const point of daily) {
    if (point.kills === null) continue;
    const previous = periods.at(-1);

    if (previous && point.date <= previous.endDate) {
      previous.kills += point.kills;
      previous.partial ||= point.partial;
      continue;
    }

    const date = DateTime.makeUnsafe(point.date);

    const startDate = DateTime.formatIsoDate(
      DateTime.startOf(date, unit, { weekStartsOn: 1 }),
    );

    const endDate = DateTime.formatIsoDate(
      DateTime.endOf(date, unit, { weekStartsOn: 1 }),
    );

    periods.push({
      startDate,
      endDate,
      kills: point.kills,
      partial: point.partial || point.date !== startDate,
    });
  }

  return periods;
};

const bestRecord = (records: PeriodRecord[]) => {
  const best = maxBy(records, (record) => record.kills);

  return best && best.kills > 0 ? best : null;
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

  const hourlyWeekday = Array.from({ length: 168 }, (_, i) => ({
    weekday: Math.floor(i / 24) + 1,
    hour: i % 24,
    kills: 0,
  }));

  for (const row of raw.hourlyWeekday) {
    const cell = hourlyWeekday[(row.weekday - 1) * 24 + row.hour];

    if (cell) cell.kills = row.kills;
  }

  const weekly = periodRecords(daily, "week");

  const mapNpc = (npc: typeof RawNpc.Type) => ({
    ...npc,
    share: totalKills ? (npc.totalKills / totalKills) * 100 : 0,
    deltaPercent: percentChange(npc.comparisonKills, npc.previousKills),
  });

  const worlds = new Map<
    string,
    {
      world: string;
      totalKills: number;
      comparisonKills: number;
      previousKills: number;
      daily: Array<{ date: string; kills: number | null }>;
    }
  >();

  for (const previous of raw.worldComparisons)
    worlds.set(previous.world, {
      world: previous.world,
      totalKills: 0,
      comparisonKills: previous.comparisonKills,
      previousKills: previous.previousKills,
      daily: [],
    });

  for (const row of raw.daily) {
    if (row.date < range.startDate) continue;

    const entry = worlds.get(row.world) ?? {
      world: row.world,
      totalKills: 0,
      comparisonKills: 0,
      previousKills: 0,
      daily: [],
    };

    entry.totalKills += row.kills;
    entry.daily.push({ date: row.date, kills: row.kills });
    worlds.set(row.world, entry);
  }

  for (const entry of worlds.values()) {
    const counts = new Map(entry.daily.map((day) => [day.date, day.kills]));
    entry.daily = daily.map((day) => ({
      date: day.date,
      kills: day.kills === null ? null : (counts.get(day.date) ?? 0),
    }));
  }

  return {
    ...activity,
    overview: {
      totalKills,
      activeDays,
      averagePerDay: activeDays ? totalKills / activeDays : null,
      currentStreak,
      longestStreak,
      uniqueNpcs: raw.uniqueNpcs,
    },
    weekly,
    comparison: {
      currentKills: raw.currentKills,
      previousKills: raw.previousKills,
      deltaKills: raw.currentKills - raw.previousKills,
      deltaPercent: percentChange(raw.currentKills, raw.previousKills),
      currentThrough: range.through,
      previousThrough: range.previousThrough,
      partial: true,
    },
    records: {
      bestDay: bestDay?.kills
        ? {
            startDate: bestDay.date,
            endDate: bestDay.date,
            kills: bestDay.kills,
            partial: bestDay.partial,
          }
        : null,
      bestWeek: bestRecord(weekly),
      bestMonth: bestRecord(periodRecords(daily, "month")),
    },
    hourlyWeekday,
    types: raw.types.map((type) => ({
      ...type,
      share: totalKills ? (type.totalKills / totalKills) * 100 : 0,
    })),
    npcs: raw.npcs.map(mapNpc),
    worlds: [...worlds.values()]
      .map((entry) => ({
        ...entry,
        deltaKills: entry.comparisonKills - entry.previousKills,
        deltaPercent: percentChange(entry.comparisonKills, entry.previousKills),
        share: totalKills ? (entry.totalKills / totalKills) * 100 : 0,
      }))
      .sort(
        (a, b) => b.totalKills - a.totalKills || a.world.localeCompare(b.world),
      ),
  };
};

const scopeOf = (
  query: UserKillAnalyticsQuery | UserKillActivityQuery,
): UserKillAnalyticsScope => ({
  world: query.world,
  characterId: query.characterId,
});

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
        userKillAnalyticsSql(
          userId,
          scopeOf(query),
          range,
          false,
          query.npcType,
        ),
      );

      const decoded = yield* Schema.decodeUnknownEffect(
        Schema.Struct({
          rows: Schema.Array(Schema.Struct({ payload: RawAnalytics })),
        }),
      )(rows);

      const row = decoded.rows[0];

      if (!row) return yield* Effect.die("Missing kill analytics aggregate");

      return buildKillAnalytics(row.payload, range, scopeOf(query));
    });

    return yield* cache.getOrSet(
      buildKillQueryCacheKey("user-analytics", userId, {
        days: query.days ?? 30,
        world: query.world,
        npcType: query.npcType,
        characterId: query.characterId,
        through: range.through,
        version: 3,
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
        userKillAnalyticsSql(userId, scopeOf(query), range, true),
      );

      const decoded = yield* Schema.decodeUnknownEffect(
        Schema.Struct({
          rows: Schema.Array(Schema.Struct({ payload: RawBase })),
        }),
      )(rows);

      const row = decoded.rows[0];

      if (!row) return yield* Effect.die("Missing kill activity aggregate");

      return buildKillActivity(row.payload, range, scopeOf(query));
    });

    return yield* cache.getOrSet(
      buildKillQueryCacheKey("user-activity", userId, {
        days: range.days,
        world: query.world,
        characterId: query.characterId,
        through: range.through,
        version: 3,
      }),
      UserKillActivityResponse,
      load,
      30,
      [`kill-stats:user:${userId}`],
    );
  });

  return { getUserKillAnalytics, getUserKillActivity };
};
