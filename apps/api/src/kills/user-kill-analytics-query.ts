import {
  KILL_RANKING_LIMIT,
  type UserKillAnalyticsQuery,
} from "#src/contracts/kills/analytics-schemas";
import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import {
  and,
  eq,
  sql,
  gt,
  type Subquery,
  gte,
  lte,
  lt,
  desc,
  sum,
  max,
  min,
  type SQLWrapper,
} from "drizzle-orm";
import { QueryBuilder, type AnyPgColumn } from "drizzle-orm/pg-core";
import { DateTime } from "effect";
import {
  userCharacterKillBucketTable,
  userKillBucketTable,
  userKillCharacterTable,
  userKillTotalTable,
} from "#src/database/drizzle/kill-statistics.schema";
import { statsLocalTime } from "./kill-stats-period.js";

export const getKillAnalyticsRange = (now: DateTime.Utc, days: number) => {
  const zoned = DateTime.setZoneNamedUnsafe(now, MARGONEM_TIME_ZONE);
  const today = DateTime.startOf(zoned, "day");
  const start = DateTime.subtract(today, { days: days - 1 });
  const previousStart = DateTime.subtract(start, { days });
  const through = DateTime.startOf(now, "hour");

  const previousThrough = DateTime.subtract(
    DateTime.setZoneNamedUnsafe(through, MARGONEM_TIME_ZONE),
    { days },
  );

  return {
    days,
    startDate: DateTime.formatIsoDate(start),
    endDate: DateTime.formatIsoDate(today),
    start: DateTime.formatIso(start),
    previousStart: DateTime.formatIso(previousStart),
    through: DateTime.formatIso(through),
    previousThrough: DateTime.formatIso(previousThrough),
  };
};

export type KillAnalyticsRange = ReturnType<typeof getKillAnalyticsRange>;

export type UserKillAnalyticsScope = {
  readonly world?: string;
  readonly characterId?: string;
};

const ISO_UTC = 'YYYY-MM-DD"T"HH24:MI:SS"Z"';

export const userKillAnalyticsSql = (
  discordUserId: string,
  { world, characterId, npcType, npcLimit }: UserKillAnalyticsQuery,
  range: KillAnalyticsRange,
  activityOnly: boolean,
) => {
  const bucket = characterId
    ? userCharacterKillBucketTable
    : userKillBucketTable;

  const total = characterId ? userKillCharacterTable : userKillTotalTable;

  const scope = (table: {
    readonly discordUserId: AnyPgColumn;
    readonly world: AnyPgColumn;
    readonly characterId?: AnyPgColumn;
  }) =>
    and(
      eq(table.discordUserId, discordUserId),
      world ? eq(table.world, world) : undefined,
      characterId && table.characterId
        ? eq(table.characterId, characterId)
        : undefined,
    );

  const q = new QueryBuilder();

  const iso = (value: SQLWrapper) =>
    sql`to_char(${value} at time zone 'UTC', ${ISO_UTC})`;

  const trackedSince = characterId
    ? q
        .select({ first: iso(min(userKillCharacterTable.firstKilledAt)) })
        .from(userKillCharacterTable)
        .where(eq(userKillCharacterTable.discordUserId, discordUserId))
    : sql`null`;

  const lifetime = q
    .select({ kills: sum(total.kills) })
    .from(total)
    .where(scope(total));

  const coverage = q.$with("coverage").as(
    q
      .select({
        timed: sql`coalesce(${sum(bucket.kills)},0)`.as("timed"),
        first: iso(min(bucket.periodStart)).as("first"),
      })
      .from(bucket)
      .where(scope(bucket)),
  );

  const start = new Date(range.start);
  const through = new Date(range.through);
  const previousThrough = new Date(range.previousThrough);

  const buckets = q.$with("buckets").as(
    q
      .select({
        world: bucket.world,
        npcId: bucket.npcId,
        kills: bucket.kills,
        periodStart: bucket.periodStart,
      })
      .from(bucket)
      .where(
        and(
          scope(bucket),
          gte(
            bucket.periodStart,
            activityOnly ? start : new Date(range.previousStart),
          ),
          lte(bucket.periodStart, through),
        ),
      ),
  );

  const hours = q.$with("hours").as(
    q
      .select({
        world: buckets.world,
        local: statsLocalTime(buckets.periodStart).as("local"),
        kills: sum(buckets.kills).as("kills"),
      })
      .from(buckets)
      .where(activityOnly ? undefined : gte(buckets.periodStart, start))
      .groupBy(buckets.world, buckets.periodStart),
  );

  const local = hours.local;
  const day = sql`${local}::date`;

  const daily = q
    .select({
      date: sql`to_char(${day},'YYYY-MM-DD')`.as("date"),
      world: hours.world,
      kills: sum(hours.kills).as("kills"),
    })
    .from(hours)
    .groupBy(day, hours.world)
    .as("daily");

  const list = (rows: Subquery) =>
    q
      .select({
        value: sql`coalesce(json_agg(${sql.identifier(rows._.alias)}), '[]'::json)`,
      })
      .from(rows);

  const base = sql`'allTimeKills',coalesce((${lifetime}),0),'timedKills',${coverage.timed},'firstBucketAt',${coverage.first},'trackedSince',(${trackedSince}),'daily',(${list(daily)})`;

  if (activityOnly)
    return q
      .with(coverage, buckets, hours)
      .select({ payload: sql`json_build_object(${base})`.as("payload") })
      .from(coverage)
      .getSQL();

  const weekday = sql`extract(isodow from ${local})::int`;
  const hour = sql`extract(hour from ${local})::int`;

  const heatmap = q
    .select({
      weekday: weekday.as("weekday"),
      hour: hour.as("hour"),
      kills: sum(hours.kills).as("kills"),
    })
    .from(hours)
    .groupBy(weekday, hour)
    .as("heatmap");

  const current = gte(buckets.periodStart, start);

  const countWhere = (condition: SQLWrapper | undefined) =>
    sql<number>`coalesce(sum(${buckets.kills}) filter (where ${condition}),0)`;

  const totals = q.$with("totals").as(
    q
      .select({
        world: buckets.world,
        npcId: buckets.npcId,
        latest: max(buckets.periodStart).as("latest"),
        totalKills: countWhere(current).as("totalKills"),
        comparisonKills: countWhere(
          and(current, lt(buckets.periodStart, through)),
        ).as("comparisonKills"),
        previousKills: countWhere(lt(buckets.periodStart, previousThrough)).as(
          "previousKills",
        ),
      })
      .from(buckets)
      .groupBy(buckets.world, buckets.npcId),
  );

  const worlds = q
    .select({
      world: totals.world,
      totalKills: sum(totals.totalKills).as("totalKills"),
      comparisonKills: sum(totals.comparisonKills).as("comparisonKills"),
      previousKills: sum(totals.previousKills).as("previousKills"),
    })
    .from(totals)
    .groupBy(totals.world)
    .as("worlds");

  const npcs = q.$with("npcs").as(
    q
      .select({
        world: bucket.world,
        npcId: bucket.npcId,
        npcName: bucket.npcName,
        npcType: bucket.npcType,
        npcLvl: bucket.npcLvl,
        npcProf: bucket.npcProf,
        npcIcon: bucket.npcIcon,
        totalKills: totals.totalKills,
        comparisonKills: totals.comparisonKills,
        previousKills: totals.previousKills,
      })
      .from(totals)
      .innerJoin(
        bucket,
        and(
          scope(bucket),
          gte(bucket.periodStart, start),
          lte(bucket.periodStart, through),
          eq(bucket.world, totals.world),
          eq(bucket.npcId, totals.npcId),
          eq(bucket.periodStart, totals.latest),
        ),
      )
      .where(gt(totals.totalKills, 0)),
  );

  const types = q
    .select({
      npcType: npcs.npcType,
      totalKills: sum(npcs.totalKills).as("totalKills"),
    })
    .from(npcs)
    .groupBy(npcs.npcType)
    .orderBy(desc(sum(npcs.totalKills)), sql`${npcs.npcType}::text`)
    .as("types");

  const ranked = q
    .select()
    .from(npcs)
    .where(npcType ? eq(npcs.npcType, npcType) : undefined)
    .orderBy(desc(npcs.totalKills), npcs.world, npcs.npcId)
    .limit(npcLimit ?? KILL_RANKING_LIMIT)
    .as("ranked");

  return q
    .with(coverage, buckets, hours, totals, npcs)
    .select({
      payload:
        sql`json_build_object(${base},'hourlyWeekday',(${list(heatmap)}),'worldComparisons',(${list(worlds)}),'types',(${list(types)}),'npcs',(${list(ranked)}))`.as(
          "payload",
        ),
    })
    .from(coverage)
    .getSQL();
};
