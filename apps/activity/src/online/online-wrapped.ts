import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import type { PgClient } from "@effect/sql-pg";
import {
  WRAPPED_TEST_WORLD,
  type WrappedOnline,
} from "@lootlog/schema/wrapped";
import { and, between, eq, ne, sql as drizzleSql } from "drizzle-orm";
import { Effect } from "effect";
import type { ActivityDatabaseValue } from "#src/database/database";
import { userOnlineDays } from "#src/database/schema";

interface OnlineSession {
  readonly startedAtMs: number;
  readonly seconds: number;
  readonly logoutLocalTime: string | null;
}

interface OnlineLocalHour {
  readonly date: string;
  readonly hour: number;
  readonly seconds: number;
}

interface OnlineWorldTime {
  readonly world: string;
  readonly seconds: number;
}

interface WrappedOnlineFacts {
  readonly sessions: ReadonlyArray<OnlineSession>;
  readonly hours: ReadonlyArray<OnlineLocalHour>;
  readonly worlds: ReadonlyArray<OnlineWorldTime>;
}

const NIGHT_ENDS_AT_MINUTE = 6 * 60;

const DAY_MS = 86_400_000;

const toMinutes = (seconds: number) => Math.round(seconds / 60);

const totalSeconds = (rows: ReadonlyArray<{ readonly seconds: number }>) =>
  rows.reduce((total, row) => total + row.seconds, 0);

const nightRank = (localTime: string) => {
  const minute =
    Number(localTime.slice(0, 2)) * 60 + Number(localTime.slice(3, 5));

  return (minute + 24 * 60 - NIGHT_ENDS_AT_MINUTE) % (24 * 60);
};

const isoWeekdayIndex = (date: string) =>
  (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

const longestRunOfConsecutiveDays = (dates: ReadonlyArray<string>) => {
  let longest = 0;
  let current = 0;
  let previous = Number.NaN;

  for (const day of dates
    .map((date) => Date.parse(`${date}T00:00:00Z`) / DAY_MS)
    .sort((left, right) => left - right)) {
    current = day - previous === 1 ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = day;
  }

  return longest;
};

export const summarizeWrappedOnline = ({
  sessions,
  hours,
  worlds,
}: WrappedOnlineFacts): WrappedOnline => {
  const secondsByHour = Array.from({ length: 24 }, () => 0);
  const secondsByWeekday = Array.from({ length: 7 }, () => 0);

  for (const { date, hour, seconds } of hours) {
    const weekday = isoWeekdayIndex(date);

    secondsByHour[hour] = (secondsByHour[hour] ?? 0) + seconds;
    secondsByWeekday[weekday] = (secondsByWeekday[weekday] ?? 0) + seconds;
  }

  const activeDates = [...new Set(hours.map(({ date }) => date))];

  const latestLogout = sessions
    .flatMap(({ logoutLocalTime }) => logoutLocalTime ?? [])
    .reduce<string | null>(
      (latest, time) =>
        latest === null || nightRank(time) > nightRank(latest) ? time : latest,
      null,
    );

  return {
    trackedSince: sessions.length
      ? new Date(
          Math.min(...sessions.map(({ startedAtMs }) => startedAtMs)),
        ).toISOString()
      : null,
    minutes: toMinutes(totalSeconds(sessions)),
    activeDays: activeDates.length,
    longestDayStreak: longestRunOfConsecutiveDays(activeDates),
    longestSessionMinutes: toMinutes(
      Math.max(0, ...sessions.map(({ seconds }) => seconds)),
    ),
    latestLogout,
    minutesByHour: secondsByHour.map(toMinutes),
    minutesByWeekday: secondsByWeekday.map(toMinutes),
    worlds: worlds
      .filter(({ seconds }) => seconds > 0)
      .map(({ world, seconds }) => ({ world, minutes: toMinutes(seconds) }))
      .sort((left, right) => right.minutes - left.minutes),
  };
};

export const readWrappedOnlineFacts = (
  sql: PgClient.PgClient,
  db: ActivityDatabaseValue,
  userId: string,
  start: string,
  end: string,
) => {
  const window = drizzleSql`tstzmultirange(tstzrange(${start}::timestamptz, ${end}::timestamptz))`;

  const merged = sql`
    SELECT COALESCE(range_agg(spans), '{}'::tstzmultirange)
      * tstzmultirange(tstzrange(${start}::timestamptz, ${end}::timestamptz)) AS spans
    FROM "UserOnlineDay"
    WHERE "userId" = ${userId}
      AND "world" <> ${WRAPPED_TEST_WORLD}
      AND "date" BETWEEN (${start}::timestamptz AT TIME ZONE ${MARGONEM_TIME_ZONE})::date
        AND ((${end}::timestamptz - interval '1 microsecond') AT TIME ZONE ${MARGONEM_TIME_ZONE})::date`;

  return Effect.all(
    {
      sessions: sql<OnlineSession>`
        SELECT (EXTRACT(epoch FROM lower(s)) * 1000)::double precision AS "startedAtMs",
          EXTRACT(epoch FROM upper(s) - lower(s))::double precision AS seconds,
          CASE WHEN upper(s) < ${end}::timestamptz
            THEN to_char(upper(s) AT TIME ZONE ${MARGONEM_TIME_ZONE}, 'HH24:MI') END AS "logoutLocalTime"
        FROM (${merged}) merged
        CROSS JOIN LATERAL unnest(merged.spans) AS s`,
      hours: sql<OnlineLocalHour>`
        SELECT (g AT TIME ZONE ${MARGONEM_TIME_ZONE})::date::text AS date,
          EXTRACT(hour FROM g AT TIME ZONE ${MARGONEM_TIME_ZONE})::int AS hour,
          sum(EXTRACT(epoch FROM LEAST(upper(s), g + interval '1 hour') - GREATEST(lower(s), g)))::double precision AS seconds
        FROM (${merged}) merged
        CROSS JOIN LATERAL unnest(merged.spans) AS s
        CROSS JOIN LATERAL generate_series(
          date_trunc('hour', lower(s), 'UTC'),
          upper(s) - interval '1 microsecond',
          interval '1 hour') g
        GROUP BY 1, 2`,
      worlds: db
        .select({
          world: userOnlineDays.world,
          seconds: drizzleSql<number>`sum((
            SELECT COALESCE(sum(EXTRACT(epoch FROM upper(s) - lower(s))), 0)
            FROM unnest(${userOnlineDays.spans} * ${window}) AS s
          ))::double precision`,
        })
        .from(userOnlineDays)
        .where(
          and(
            eq(userOnlineDays.userId, userId),
            ne(userOnlineDays.world, ""),
            ne(userOnlineDays.world, WRAPPED_TEST_WORLD),
            between(
              userOnlineDays.date,
              drizzleSql<string>`(${start}::timestamptz AT TIME ZONE ${MARGONEM_TIME_ZONE})::date`,
              drizzleSql<string>`((${end}::timestamptz - interval '1 microsecond') AT TIME ZONE ${MARGONEM_TIME_ZONE})::date`,
            ),
          ),
        )
        .groupBy(userOnlineDays.world),
    },
    { concurrency: "unbounded" },
  );
};
