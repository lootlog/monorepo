import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { onlineHistoryCutoff } from "./online-retention.js";
import { rebuildOnlineDays, upsertOnlineDays } from "./online-days.js";
import {
  readWrappedOnlineFacts,
  summarizeWrappedOnline,
} from "./online-wrapped.js";
import type { WrappedOnline, WrappedYearOfUser } from "@lootlog/schema/wrapped";
import { PgClient } from "@effect/sql-pg";
import { Clock, Context, Effect, Layer, Schema } from "effect";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import {
  eq,
  gte,
  and,
  count,
  inArray,
  lt,
  lte,
  sql as drizzleSql,
} from "drizzle-orm";
import {
  ActivityDatabase,
  type ActivityDatabaseFailure,
} from "#src/database/database";
import { userOnlineDays, userOnlineIntervals } from "#src/database/schema";
import type {
  UserOnlineCheckpointV1,
  UserOnlineEventV1,
} from "@lootlog/protocol/rabbit/events";
import type {
  UserOnlineQuery,
  UserOnlineResponse,
} from "#src/http-api/contracts/users/schemas";

export class OnlineIngestRejected extends TaggedErrorClass<
  OnlineIngestRejected,
  { readonly brand: unique symbol }
>()("OnlineIngestRejected", { message: Schema.String }) {}

const isSessionId = Schema.is(Schema.String.check(Schema.isGUID()));

const isGatewaySegment = (event: UserOnlineCheckpointV1) =>
  isSessionId(event.sessionId) &&
  event.segmentId.startsWith(`${event.sessionId}:`) &&
  Number(event.segmentId.slice(event.sessionId.length + 1)) ===
    Date.parse(event.startedAt);

export interface OnlineRepositoryValue {
  readonly confirmEventPresence: (request: {
    world: string;
    at: number;
    userIds: readonly string[];
  }) => Effect.Effect<string[], ActivityDatabaseFailure>;
  readonly ingest: (
    event: UserOnlineEventV1,
  ) => Effect.Effect<void, OnlineIngestRejected | ActivityDatabaseFailure>;
  readonly find: (
    userId: string,
    query: UserOnlineQuery,
  ) => Effect.Effect<UserOnlineResponse, ActivityDatabaseFailure>;
  readonly wrapped: (
    range: WrappedYearOfUser,
  ) => Effect.Effect<WrappedOnline, ActivityDatabaseFailure>;
  readonly prune: Effect.Effect<void, ActivityDatabaseFailure>;
}

export class OnlineRepository extends Context.Service<
  OnlineRepository,
  OnlineRepositoryValue
>()("@lootlog/activity/OnlineRepository") {
  static readonly layer = Layer.effect(
    OnlineRepository,
    Effect.gen(function* () {
      const sql = yield* PgClient.PgClient;
      const db = yield* ActivityDatabase;

      const ingest = Effect.fn("OnlineRepository.ingest")(function* (
        event: UserOnlineEventV1,
      ) {
        const now = yield* Clock.currentTimeMillis;

        if (Date.parse(event.observedAt) > now + 60_000)
          return yield* new OnlineIngestRejected({
            message: "Online observation is in the future",
          });

        if (event.type === "collector") {
          yield* sql`INSERT INTO "UserOnlineCollector" (id, "trackingStartedAt", "observedAt", status, "degradedUntil")
          VALUES (1, CASE WHEN ${event.status} = 'healthy' THEN ${event.observedAt}::timestamptz ELSE NULL END, ${event.observedAt}::timestamptz, ${event.status}, CASE WHEN ${event.status} = 'degraded' THEN ${event.observedAt}::timestamptz + interval '180 seconds' ELSE NULL END)
          ON CONFLICT (id) DO UPDATE SET
            "degradedUntil" = GREATEST("UserOnlineCollector"."degradedUntil", EXCLUDED."degradedUntil"),
            "trackingStartedAt" = LEAST("UserOnlineCollector"."trackingStartedAt", EXCLUDED."trackingStartedAt"),
            "observedAt" = GREATEST("UserOnlineCollector"."observedAt", EXCLUDED."observedAt"),
            status = CASE WHEN EXCLUDED."observedAt" > "UserOnlineCollector"."observedAt"
              OR (EXCLUDED."observedAt" = "UserOnlineCollector"."observedAt" AND EXCLUDED.status = 'degraded')
              THEN EXCLUDED.status ELSE "UserOnlineCollector".status END`;

          return;
        }

        if (
          Date.parse(event.startedAt) > Date.parse(event.endedAt) ||
          Date.parse(event.endedAt) > Date.parse(event.observedAt)
        ) {
          return yield* new OnlineIngestRejected({
            message: "Invalid online interval ordering",
          });
        }

        if (!isGatewaySegment(event))
          return yield* new OnlineIngestRejected({
            message: "Online segment id does not match its session and start",
          });

        const cutoff = onlineHistoryCutoff(now);

        if (Date.parse(event.endedAt) <= Date.parse(cutoff)) return;
        yield* sql.withTransaction(
          Effect.gen(function* () {
            const inserted = yield* sql<{
              world: string | null;
              wasKnown: boolean;
            }>`WITH prior AS (
              SELECT 1 FROM "UserOnlineInterval"
              WHERE "userId" = ${event.userId} AND "sessionId" = ${event.sessionId}::uuid AND "segmentStartedAt" = ${event.startedAt}::timestamptz AND "world" IS NOT NULL
            ) INSERT INTO "UserOnlineInterval" ("userId", "sessionId", "segmentStartedAt", "world", "startedAt", "endedAt", "observedAt")
          VALUES (${event.userId}, ${event.sessionId}::uuid, ${event.startedAt}::timestamptz, ${event.world ?? null}, GREATEST(${event.startedAt}::timestamptz, ${cutoff}::timestamptz), ${event.endedAt}::timestamptz, ${event.observedAt}::timestamptz)
          ON CONFLICT ("userId", "sessionId", "segmentStartedAt") DO UPDATE
          SET "world" = CASE WHEN "UserOnlineInterval"."world" IS NULL OR EXCLUDED."world" IS NULL THEN NULL ELSE "UserOnlineInterval"."world" END,
              "startedAt" = GREATEST("UserOnlineInterval"."startedAt", EXCLUDED."startedAt"),
              "endedAt" = GREATEST("UserOnlineInterval"."endedAt", EXCLUDED."endedAt"),
              "observedAt" = GREATEST("UserOnlineInterval"."observedAt", EXCLUDED."observedAt")
          WHERE GREATEST("UserOnlineInterval"."startedAt", ${cutoff}::timestamptz) = EXCLUDED."startedAt"
            AND ("UserOnlineInterval"."world" IS NULL OR EXCLUDED."world" IS NULL OR "UserOnlineInterval"."world" = EXCLUDED."world")
          RETURNING "world", EXISTS (SELECT 1 FROM prior) AS "wasKnown"`;

            if (!inserted.length)
              return yield* new OnlineIngestRejected({
                message: "Online segment start or world cannot change",
              });
            yield* inserted[0]?.world === null && inserted[0].wasKnown
              ? rebuildOnlineDays(
                  sql,
                  event.userId,
                  cutoff > event.startedAt ? cutoff : event.startedAt,
                  event.endedAt,
                )
              : upsertOnlineDays(
                  sql,
                  sql`SELECT ${event.userId}::text AS "userId", ${inserted[0]?.world ?? null}::text AS world,
                    GREATEST(${event.startedAt}::timestamptz, ${cutoff}::timestamptz) AS start, ${event.endedAt}::timestamptz AS finish`,
                );

            yield* sql`INSERT INTO "UserOnlineTracking" ("userId", "lastObservedAt")
          VALUES (${event.userId}, ${event.observedAt}::timestamptz)
          ON CONFLICT ("userId") DO UPDATE
          SET "lastObservedAt" = GREATEST("UserOnlineTracking"."lastObservedAt", EXCLUDED."lastObservedAt")`;
          }),
        );
      });

      const find = Effect.fn("OnlineRepository.find")(function* (
        userId: string,
        query: UserOnlineQuery,
      ) {
        const now = yield* Clock.currentTimeMillis;
        const nowIso = new Date(now).toISOString();

        const cutoff = onlineHistoryCutoff(now);

        const metadata = yield* sql<{
          trackingStartedAt: string | null;
          lastObservedAt: string | null;
          healthy: boolean;
        }>`
        SELECT c."trackingStartedAt"::text AS "trackingStartedAt", t."lastObservedAt"::text AS "lastObservedAt",
          COALESCE(c.status = 'healthy' AND c."observedAt" >= ${nowIso}::timestamptz - interval '180 seconds' AND (c."degradedUntil" IS NULL OR c."degradedUntil" <= ${nowIso}::timestamptz), false) AS healthy
        FROM (SELECT 1) seed LEFT JOIN "UserOnlineTracking" t ON t."userId" = ${userId}
        LEFT JOIN "UserOnlineCollector" c ON c.id = 1`;

        const meta = metadata[0];

        const trackingStartedAt = meta?.trackingStartedAt
          ? new Date(meta.trackingStartedAt).toISOString()
          : null;

        const lastObservedAt = meta?.lastObservedAt
          ? new Date(meta.lastObservedAt).toISOString()
          : null;

        const days = yield* sql<{
          date: string;
          onlineSeconds: number | null;
          partial: boolean;
          worlds: string[];
          worldsComplete: boolean;
        }>`
        WITH days AS (
          SELECT d::date AS date, d::timestamp AT TIME ZONE ${MARGONEM_TIME_ZONE} AS start,
            (d::date + 1)::timestamp AT TIME ZONE ${MARGONEM_TIME_ZONE} AS finish
          FROM generate_series(${query.from}::date::timestamp, ${query.to}::date::timestamp, interval '1 day') d
        ), retained AS (
          SELECT date, world, spans * tstzmultirange(tstzrange(${cutoff}::timestamptz, NULL)) AS spans
          FROM "UserOnlineDay"
          WHERE "userId" = ${userId} AND date BETWEEN ${query.from}::date AND ${query.to}::date
        ), day_agg AS (
          SELECT date,
            COALESCE(array_agg(world ORDER BY world) FILTER (WHERE world <> ''), '{}') AS worlds,
            bool_or(world = '') AS unknown,
            COALESCE(range_agg(spans) FILTER (WHERE ${query.world ?? null}::text IS NULL OR world = ${query.world ?? null}::text), '{}'::tstzmultirange) AS spans
          FROM retained
          WHERE NOT isempty(spans)
          GROUP BY date
        ), day_stats AS (
          SELECT day_agg.date, day_agg.worlds, day_agg.unknown,
            COALESCE((
              SELECT sum(EXTRACT(epoch FROM (upper(s) - lower(s))))
              FROM unnest(day_agg.spans) AS s
            ), 0) AS seconds
          FROM day_agg
        )
        SELECT days.date::text AS date,
          COALESCE(day_stats.worlds, '{}') AS worlds,
          NOT COALESCE(day_stats.unknown, false) AS "worldsComplete",
          CASE WHEN ${trackingStartedAt}::timestamptz IS NULL OR days.finish <= ${trackingStartedAt}::timestamptz
            OR days.finish <= ${cutoff}::timestamptz OR days.start > ${nowIso}::timestamptz THEN NULL
          WHEN (days.start < ${trackingStartedAt}::timestamptz OR days.start < ${cutoff}::timestamptz)
            AND COALESCE(day_stats.seconds, 0) = 0 THEN NULL
          ELSE COALESCE(day_stats.seconds, 0)::double precision END AS "onlineSeconds",
          COALESCE(days.start < ${trackingStartedAt}::timestamptz AND days.finish > ${trackingStartedAt}::timestamptz, false)
            OR (days.start <= ${nowIso}::timestamptz AND days.finish > ${nowIso}::timestamptz)
            OR (days.start < ${cutoff}::timestamptz AND days.finish > ${cutoff}::timestamptz) AS partial
        FROM days
        LEFT JOIN day_stats ON day_stats.date = days.date
        ORDER BY days.date`;

        return {
          timezone: MARGONEM_TIME_ZONE,
          trackingStartedAt,
          lastObservedAt,
          status: !trackingStartedAt
            ? ("unavailable" as const)
            : meta?.healthy
              ? ("fresh" as const)
              : ("stale" as const),
          world: query.world ?? null,
          days,
        };
      });

      const wrapped = Effect.fn("OnlineRepository.wrapped")(function* (
        range: WrappedYearOfUser,
      ) {
        const retainedFrom = Math.max(
          Date.parse(range.start),
          Date.parse(onlineHistoryCutoff(yield* Clock.currentTimeMillis)),
        );

        const until = Date.parse(range.end);

        if (retainedFrom >= until)
          return summarizeWrappedOnline({
            sessions: [],
            hours: [],
            worlds: [],
          });

        return summarizeWrappedOnline(
          yield* readWrappedOnlineFacts(
            sql,
            db,
            range.userId,
            new Date(retainedFrom).toISOString(),
            new Date(until).toISOString(),
          ),
        );
      });

      const prune = Effect.gen(function* () {
        const now = yield* Clock.currentTimeMillis;

        const cutoff = onlineHistoryCutoff(now);

        const windowStart = new Date(
          Math.floor(now / 3600_000) * 3600_000,
        ).toISOString();

        let pending = true;

        while (pending) {
          pending = yield* sql.withTransaction(
            Effect.gen(function* () {
              yield* sql`SET LOCAL statement_timeout = '5s'`;
              yield* sql`SET LOCAL lock_timeout = '1s'`;

              const lock = yield* sql<{ acquired: boolean }>`
                SELECT pg_try_advisory_xact_lock(hashtext('lootlog:activity:online-retention')) AS acquired`;

              if (!lock[0]?.acquired) return false;

              const state = yield* sql<{ cutoff: string; completed: boolean }>`
                INSERT INTO "UserOnlineRetention" (id, "windowStart", cutoff, completed)
                VALUES (1, ${windowStart}::timestamptz, ${cutoff}::timestamptz, false)
                ON CONFLICT (id) DO UPDATE SET
                  "windowStart" = EXCLUDED."windowStart", cutoff = EXCLUDED.cutoff, completed = false
                WHERE "UserOnlineRetention".completed AND "UserOnlineRetention"."windowStart" < EXCLUDED."windowStart"
                RETURNING cutoff::text, completed`;

              const current =
                state[0] ??
                (yield* sql<{ cutoff: string; completed: boolean }>`
                SELECT cutoff::text, completed FROM "UserOnlineRetention" WHERE id = 1`)[0];

              if (!current || current.completed) return false;

              const retentionCutoff = new Date(current.cutoff);

              const expiredBatch = db
                .select({ ctid: drizzleSql<string>`ctid`.as("ctid") })
                .from(userOnlineIntervals)
                .where(
                  and(
                    lte(userOnlineIntervals.startedAt, retentionCutoff),
                    lte(userOnlineIntervals.endedAt, retentionCutoff),
                  ),
                )
                .orderBy(userOnlineIntervals.startedAt)
                .limit(1000)
                .for("update");

              const removed = db.$with("removed").as(
                db
                  .delete(userOnlineIntervals)
                  .where(inArray(drizzleSql`ctid`, expiredBatch))
                  .returning({ value: drizzleSql`1`.as("value") }),
              );

              const expired = yield* db
                .with(removed)
                .select({ count: count() })
                .from(removed);

              if (expired[0]?.count === 1000) return true;

              const trimmed = yield* sql<{ count: number }>`
                WITH updated AS (
                  UPDATE "UserOnlineInterval" SET "startedAt" = ${current.cutoff}::timestamptz
                  WHERE ctid IN (
                    SELECT ctid FROM "UserOnlineInterval"
                    WHERE "startedAt" < ${current.cutoff}::timestamptz
                      AND "endedAt" > ${current.cutoff}::timestamptz
                    ORDER BY "startedAt" LIMIT 1000 FOR UPDATE
                  ) RETURNING 1
                ) SELECT count(*)::int AS count FROM updated`;

              if (trimmed[0]?.count === 1000) return true;

              const expiredDays = db
                .select({ ctid: drizzleSql<string>`ctid`.as("ctid") })
                .from(userOnlineDays)
                .where(
                  lt(
                    userOnlineDays.date,
                    drizzleSql<string>`(${current.cutoff}::timestamptz AT TIME ZONE ${MARGONEM_TIME_ZONE})::date`,
                  ),
                )
                .limit(1000)
                .for("update");

              const removedDays = db.$with("removed_days").as(
                db
                  .delete(userOnlineDays)
                  .where(inArray(drizzleSql`ctid`, expiredDays))
                  .returning({ value: drizzleSql`1`.as("value") }),
              );

              const expiredDayCount = yield* db
                .with(removedDays)
                .select({ count: count() })
                .from(removedDays);

              if (expiredDayCount[0]?.count === 1000) return true;

              const tracking = yield* sql<{ count: number }>`
                WITH removed AS (
                  DELETE FROM "UserOnlineTracking" WHERE ctid IN (
                    SELECT ctid FROM "UserOnlineTracking"
                    WHERE "lastObservedAt" <= ${current.cutoff}::timestamptz
                    ORDER BY "lastObservedAt" LIMIT 1000 FOR UPDATE
                  ) RETURNING 1
                ) SELECT count(*)::int AS count FROM removed`;

              if (tracking[0]?.count === 1000) return true;

              yield* sql`UPDATE "UserOnlineRetention" SET completed = true WHERE id = 1`;

              return true;
            }),
          );
        }
      }).pipe(Effect.withSpan("OnlineRepository.prune"));

      const confirmEventPresence: OnlineRepositoryValue["confirmEventPresence"] =
        Effect.fn("OnlineRepository.confirmEventPresence")(function* ({
          world,
          at,
          userIds,
        }) {
          if (
            !userIds.length ||
            at < Date.parse(onlineHistoryCutoff(yield* Clock.currentTimeMillis))
          )
            return [];
          const instant = new Date(at);

          const rows = yield* db
            .selectDistinct({ userId: userOnlineIntervals.userId })
            .from(userOnlineIntervals)
            .where(
              and(
                inArray(userOnlineIntervals.userId, userIds),
                eq(userOnlineIntervals.world, world),
                lte(userOnlineIntervals.startedAt, instant),
                gte(userOnlineIntervals.endedAt, instant),
              ),
            );

          return rows.map(({ userId }) => userId);
        });

      return OnlineRepository.of({
        ingest,
        find,
        wrapped,
        prune,
        confirmEventPresence,
      });
    }),
  ).pipe(Layer.provide(ActivityDatabase.layer));
}
