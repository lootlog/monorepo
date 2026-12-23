import {
  selectedKills,
  confirmedPoint,
  pointTotals,
  roundedPoints,
  type ScoreFilter,
} from "./event-ranking-query.js";
import { recordEventAction } from "#src/events/event-audit";
import { scoringTargetColumns } from "./event-scoring-revision.js";
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNull,
  not,
  lt,
  lte,
  or,
  sql,
} from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { Clock, Effect } from "effect";
import { chunk } from "es-toolkit";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  eventHeroKillTable,
  eventScoringRevisionTable,
  eventHeroNpcTable,
  eventKillPointTable,
  eventMapAssignmentHistoryTable,
  eventMapTable,
  eventPointsEditHistoryTable,
  eventPresenceLogTable,
  eventRankingTable,
  eventTable,
} from "#src/database/drizzle/event.schema";

type Database = ApiDatabaseValue;

type RankingKeys = { members: number[]; names: string[] };

const rankingFilter = (eventId: string, keys: RankingKeys) =>
  and(
    eq(eventRankingTable.eventId, eventId),
    inArray(eventRankingTable.heroNpcName, keys.names),
    inArray(eventRankingTable.memberId, keys.members),
  );

type RankingInsert = typeof eventRankingTable.$inferInsert;

type KillPointUpdate = Pick<
  typeof eventKillPointTable.$inferSelect,
  | "id"
  | "points"
  | "basePoints"
  | "trackingDurationSeconds"
  | "trackingDurationPercentage"
  | "bonusBreakdown"
>;

type RankingUpdate = Omit<
  typeof eventRankingTable.$inferSelect,
  "eventId" | "memberId" | "heroNpcName" | "updatedAt"
>;

const POINTS_BATCH_SIZE = 500;

const recalculationRows = (
  table: typeof eventKillPointTable | typeof eventRankingTable,
  batch: ReadonlyArray<KillPointUpdate | RankingUpdate>,
) =>
  sql`jsonb_populate_recordset(null::${table}, ${JSON.stringify(batch)}::jsonb) as recalculated`;

const recalculated = (column: PgColumn) =>
  sql`recalculated.${sql.identifier(column.name)}`;

const excluded = (column: PgColumn) =>
  sql`excluded.${sql.identifier(column.name)}`;

const increment = (column: PgColumn) => sql`${column} + ${excluded(column)}`;

const addKillToCurrentRanking = {
  totalPoints: roundedPoints(increment(eventRankingTable.totalPoints)),
  totalKills: increment(eventRankingTable.totalKills),
  totalTimeSeconds: increment(eventRankingTable.totalTimeSeconds),
  avgAfkPercentage: sql`case when ${eventRankingTable.totalKills} + ${excluded(eventRankingTable.totalKills)} = 0 then 0 else floor(((${eventRankingTable.avgAfkPercentage} * ${eventRankingTable.totalKills} + ${excluded(eventRankingTable.avgAfkPercentage)} * ${excluded(eventRankingTable.totalKills)}) / (${eventRankingTable.totalKills} + ${excluded(eventRankingTable.totalKills)})) * 100 + 0.5) / 100 end`,
  pointsModified: sql`${eventRankingTable.pointsModified} or ${excluded(eventRankingTable.pointsModified)}`,
  updatedAt: excluded(eventRankingTable.updatedAt),
};

export const addRankingRows = (
  executor: Pick<Database, "insert">,
  rows: ReadonlyArray<RankingInsert>,
) =>
  Effect.forEach(
    chunk(rows, POINTS_BATCH_SIZE),
    (batch) =>
      executor
        .insert(eventRankingTable)
        .values(batch)
        .onConflictDoUpdate({
          target: [
            eventRankingTable.eventId,
            eventRankingTable.memberId,
            eventRankingTable.heroNpcName,
          ],
          set: addKillToCurrentRanking,
        }),
    { discard: true },
  );

export function withEventLock<A>(
  database: Database,
  eventId: string,
  work: Effect.Effect<A, unknown>,
) {
  return database.transaction((transaction) =>
    Effect.gen(function* () {
      yield* transaction
        .select({ id: eventTable.id })
        .from(eventTable)
        .where(eq(eventTable.id, eventId))
        .for("update");

      return yield* work;
    }),
  );
}

export const makeEventPointsStore = (database: ApiDatabaseValue) => {
  function run<A>(
    operation: (database: Database) => Effect.Effect<A, unknown>,
  ) {
    return operation(database);
  }

  function findEvent(eventId: string, guildId?: string) {
    return run((database) =>
      database
        .select()
        .from(eventTable)
        .where(
          and(
            eq(eventTable.id, eventId),
            guildId ? eq(eventTable.guildId, guildId) : undefined,
          ),
        )
        .limit(1),
    ).pipe(Effect.map((rows) => rows[0] ?? null));
  }

  function findRankings(eventId: string, keys: RankingKeys) {
    return run((database) =>
      database
        .select()
        .from(eventRankingTable)
        .where(rankingFilter(eventId, keys)),
    );
  }

  function findRankingAdjustments(
    eventId: string,
    legacyKillPointsBefore: Date,
    keys: RankingKeys,
  ) {
    return run((database) =>
      database
        .select({
          rankingId: eventPointsEditHistoryTable.rankingId,
          points:
            sql<number>`sum(${eventPointsEditHistoryTable.newPoints} - ${eventPointsEditHistoryTable.previousPoints})`.mapWith(
              Number,
            ),
        })
        .from(eventPointsEditHistoryTable)
        .innerJoin(
          eventRankingTable,
          eq(eventRankingTable.id, eventPointsEditHistoryTable.rankingId),
        )
        .where(
          and(
            rankingFilter(eventId, keys),
            or(
              eq(eventPointsEditHistoryTable.editType, "RANKING"),
              and(
                eq(eventPointsEditHistoryTable.editType, "KILL_POINT"),
                lt(
                  eventPointsEditHistoryTable.editedAt,
                  legacyKillPointsBefore,
                ),
              ),
            ),
          ),
        )
        .groupBy(eventPointsEditHistoryTable.rankingId),
    ).pipe(
      Effect.map(
        (rows) =>
          new Map(rows.map(({ rankingId, points }) => [rankingId, points])),
      ),
    );
  }

  function addKillToRankings(
    eventId: string,
    killId: string,
    entries: ReadonlyArray<{
      memberId: number;
      points: number;
      trackingSeconds: number;
      afkPercentage: number;
      pointsModified: boolean;
    }>,
  ) {
    return run((database) =>
      database.transaction((transaction) =>
        Effect.gen(function* () {
          const kills = yield* transaction
            .select({
              heroNpcName: eventHeroNpcTable.npcName,
              outcome: eventHeroKillTable.outcome,
            })
            .from(eventHeroKillTable)
            .innerJoin(
              eventHeroNpcTable,
              eq(eventHeroNpcTable.id, eventHeroKillTable.heroNpcId),
            )
            .where(eq(eventHeroKillTable.id, killId))
            .for("share");

          const heroNpcName = kills[0]?.heroNpcName;

          if (heroNpcName === undefined) return false;

          const now = new Date(yield* Clock.currentTimeMillis);

          const rows = entries
            .toSorted((left, right) => left.memberId - right.memberId)
            .map((entry) => ({
              id: Bun.randomUUIDv7(),
              eventId,
              memberId: entry.memberId,
              heroNpcName,
              totalPoints: entry.points,
              totalKills: kills[0]?.outcome === "EFFORT" ? 0 : 1,
              totalTimeSeconds: entry.trackingSeconds,
              avgAfkPercentage: entry.afkPercentage,
              pointsModified: entry.pointsModified,
              updatedAt: now,
            }));

          yield* addRankingRows(transaction, rows);

          return true;
        }),
      ),
    );
  }

  function findRankingCarry(
    eventId: string,
    scope: ScoreFilter,
    keys: RankingKeys,
  ) {
    const selection = selectedKills(scope);

    if (!selection || keys.members.length === 0) return Effect.succeed([]);

    return database
      .select({
        memberId: eventKillPointTable.memberId,
        heroNpcName: eventHeroNpcTable.npcName,
        ...pointTotals,
        afkSum:
          sql<number>`coalesce(sum(${eventKillPointTable.afkPercentage}) filter (where ${eventHeroKillTable.outcome}='KILL'),0)`.mapWith(
            Number,
          ),
      })
      .from(eventKillPointTable)
      .innerJoin(
        eventHeroKillTable,
        eq(eventHeroKillTable.id, eventKillPointTable.killId),
      )
      .innerJoin(
        eventHeroNpcTable,
        eq(eventHeroNpcTable.id, eventHeroKillTable.heroNpcId),
      )
      .where(
        and(
          eq(eventHeroNpcTable.eventId, eventId),
          inArray(eventHeroNpcTable.npcName, keys.names),
          inArray(eventKillPointTable.memberId, keys.members),
          confirmedPoint,
          not(selection),
        ),
      )
      .groupBy(eventKillPointTable.memberId, eventHeroNpcTable.npcName);
  }

  function findKillPointsForEvent(eventId: string, scope: ScoreFilter) {
    return Effect.gen(function* () {
      const rows = yield* database
        .select({
          point: {
            id: eventKillPointTable.id,
            points: eventKillPointTable.points,
            trackingDurationSeconds:
              eventKillPointTable.trackingDurationSeconds,
            memberId: eventKillPointTable.memberId,
            killId: eventKillPointTable.killId,
            manualAdjustmentPoints: eventKillPointTable.manualAdjustmentPoints,
            timeOnMapSeconds: eventKillPointTable.timeOnMapSeconds,
            afkPercentage: eventKillPointTable.afkPercentage,
            wasPresent: eventKillPointTable.wasPresent,
            confirmedAt: eventKillPointTable.confirmedAt,
            confirmationDeadlineAt: eventKillPointTable.confirmationDeadlineAt,
          },
          kill: {
            id: eventHeroKillTable.id,
            killedAt: eventHeroKillTable.killedAt,
            minSpawnTimeAtKill: eventHeroKillTable.minSpawnTimeAtKill,
            maxSpawnTimeAtKill: eventHeroKillTable.maxSpawnTimeAtKill,
            outcome: eventHeroKillTable.outcome,
          },
          hero: {
            id: eventHeroNpcTable.id,
            npcName: eventHeroNpcTable.npcName,
            ...scoringTargetColumns,
          },
        })
        .from(eventKillPointTable)
        .innerJoin(
          eventHeroKillTable,
          eq(eventHeroKillTable.id, eventKillPointTable.killId),
        )
        .innerJoin(
          eventHeroNpcTable,
          eq(eventHeroNpcTable.id, eventHeroKillTable.heroNpcId),
        )
        .where(
          and(
            eq(eventHeroNpcTable.eventId, eventId),
            scope.heroId ? eq(eventHeroNpcTable.id, scope.heroId) : undefined,
            selectedKills(scope),
          ),
        )
        .orderBy(asc(eventKillPointTable.id));

      const heroIds = [...new Set(rows.map(({ hero }) => hero.id))];

      const maps =
        heroIds.length === 0
          ? []
          : yield* run((database) =>
              database
                .select({
                  id: eventMapTable.id,
                  heroNpcId: eventMapTable.heroNpcId,
                })
                .from(eventMapTable)
                .where(inArray(eventMapTable.heroNpcId, heroIds)),
            );

      const mapsByHero = Map.groupBy(maps, (map) => map.heroNpcId);

      return rows.map(({ point, kill, hero }) => ({
        ...point,
        kill: {
          ...kill,
          heroNpc: {
            ...hero,
            maps: mapsByHero.get(hero.id) ?? [],
          },
        },
      }));
    });
  }

  function findScoringEvidence(eventId: string, killIds: string[]) {
    return Effect.forEach(chunk(killIds, POINTS_BATCH_SIZE), (batch) =>
      database
        .select({
          id: eventHeroKillTable.id,
          evidence: eventHeroKillTable.scoringEvidence,
        })
        .from(eventHeroKillTable)
        .innerJoin(
          eventHeroNpcTable,
          eq(eventHeroNpcTable.id, eventHeroKillTable.heroNpcId),
        )
        .where(
          and(
            eq(eventHeroNpcTable.eventId, eventId),
            inArray(eventHeroKillTable.id, batch),
          ),
        ),
    ).pipe(Effect.map((rows) => rows.flat()));
  }

  function findAssignments(
    mapIds: string[],
    memberIds: number[],
    latest: Date,
    earliest: Date,
  ) {
    if (mapIds.length === 0 || memberIds.length === 0)
      return Effect.succeed([]);

    return run((database) =>
      database
        .select({
          mapId: eventMapAssignmentHistoryTable.mapId,
          memberId: eventMapAssignmentHistoryTable.memberId,
          assignedAt: eventMapAssignmentHistoryTable.assignedAt,
          unassignedAt: eventMapAssignmentHistoryTable.unassignedAt,
        })
        .from(eventMapAssignmentHistoryTable)
        .where(
          and(
            inArray(eventMapAssignmentHistoryTable.mapId, mapIds),
            inArray(eventMapAssignmentHistoryTable.memberId, memberIds),
            lte(eventMapAssignmentHistoryTable.assignedAt, latest),
            or(
              isNull(eventMapAssignmentHistoryTable.unassignedAt),
              gte(eventMapAssignmentHistoryTable.unassignedAt, earliest),
            ),
          ),
        )
        .orderBy(asc(eventMapAssignmentHistoryTable.assignedAt)),
    );
  }

  function applyRecalculation(
    killPointUpdates: KillPointUpdate[],
    {
      updates,
      creates,
      deletes,
    }: {
      updates: RankingUpdate[];
      creates: Omit<RankingInsert, "id" | "updatedAt">[];
      deletes: string[];
    },
    revisions: Array<{
      revision: typeof eventScoringRevisionTable.$inferInsert;
      killIds: string[];
    }>,
  ) {
    return run((database) =>
      database.transaction((transaction) =>
        Effect.gen(function* () {
          for (const { revision, killIds } of revisions) {
            yield* transaction
              .insert(eventScoringRevisionTable)
              .values(revision)
              .onConflictDoNothing();

            for (const batch of chunk(killIds, POINTS_BATCH_SIZE))
              yield* transaction
                .update(eventHeroKillTable)
                .set({ scoringRevisionId: revision.id })
                .where(inArray(eventHeroKillTable.id, batch));
          }

          for (const batch of chunk(killPointUpdates, POINTS_BATCH_SIZE))
            yield* transaction
              .update(eventKillPointTable)
              .set({
                basePoints: recalculated(eventKillPointTable.basePoints),
                points: recalculated(eventKillPointTable.points),
                trackingDurationSeconds: recalculated(
                  eventKillPointTable.trackingDurationSeconds,
                ),
                trackingDurationPercentage: recalculated(
                  eventKillPointTable.trackingDurationPercentage,
                ),
                bonusBreakdown: recalculated(
                  eventKillPointTable.bonusBreakdown,
                ),
              })
              .from(recalculationRows(eventKillPointTable, batch))
              .where(
                eq(
                  eventKillPointTable.id,
                  recalculated(eventKillPointTable.id),
                ),
              );

          const updatedAt = new Date(yield* Clock.currentTimeMillis);

          for (const batch of chunk(updates, POINTS_BATCH_SIZE))
            yield* transaction
              .update(eventRankingTable)
              .set({
                totalPoints: recalculated(eventRankingTable.totalPoints),
                manualAdjustmentPoints: recalculated(
                  eventRankingTable.manualAdjustmentPoints,
                ),
                totalKills: recalculated(eventRankingTable.totalKills),
                totalTimeSeconds: recalculated(
                  eventRankingTable.totalTimeSeconds,
                ),
                avgAfkPercentage: recalculated(
                  eventRankingTable.avgAfkPercentage,
                ),
                pointsModified: recalculated(eventRankingTable.pointsModified),
                updatedAt,
              })
              .from(recalculationRows(eventRankingTable, batch))
              .where(
                eq(eventRankingTable.id, recalculated(eventRankingTable.id)),
              );

          for (const batch of chunk(creates, POINTS_BATCH_SIZE))
            yield* transaction.insert(eventRankingTable).values(
              batch.map((data) => ({
                ...data,
                id: Bun.randomUUIDv7(),
                updatedAt,
              })),
            );

          for (const batch of chunk(deletes, POINTS_BATCH_SIZE))
            yield* transaction
              .delete(eventRankingTable)
              .where(inArray(eventRankingTable.id, batch));
          yield* recordEventAction(transaction);
        }),
      ),
    );
  }

  function findPresenceLogs(
    mapIds: string[],
    memberIds: number[],
    until: Date,
    since?: Date,
  ) {
    if (!mapIds.length || !memberIds.length) return Effect.succeed([]);

    return database
      .select({
        memberId: eventPresenceLogTable.memberId,
        mapId: eventPresenceLogTable.mapId,
        isAfk: eventPresenceLogTable.isAfk,
        startedAt: eventPresenceLogTable.startedAt,
        endedAt: eventPresenceLogTable.endedAt,
      })
      .from(eventPresenceLogTable)
      .where(
        and(
          inArray(eventPresenceLogTable.mapId, mapIds),
          inArray(eventPresenceLogTable.memberId, memberIds),
          lt(eventPresenceLogTable.startedAt, until),
          since
            ? or(
                isNull(eventPresenceLogTable.endedAt),
                gte(eventPresenceLogTable.endedAt, since),
              )
            : undefined,
        ),
      );
  }

  return {
    addKillToRankings,
    applyRecalculation,
    findAssignments,
    findEvent,
    findKillPointsForEvent,
    findPresenceLogs,
    findRankingAdjustments,
    findRankings,
    findRankingCarry,
    findScoringEvidence,
    withEventLock: <A>(eventId: string, work: Effect.Effect<A, unknown>) =>
      withEventLock(database, eventId, work),
  };
};

export type EventPointsStore = ReturnType<typeof makeEventPointsStore>;
