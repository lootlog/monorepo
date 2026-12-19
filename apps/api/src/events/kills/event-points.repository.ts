import { selectEventKillPoints } from "#src/events/kills/event-point-query";

import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNull,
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
  eventHeroNpcTable,
  eventKillPointTable,
  eventMapAssignmentHistoryTable,
  eventMapTable,
  eventPointsEditHistoryTable,
  eventPresenceLogTable,
  eventRankingTable,
  eventRespawnWindowSummaryTable,
  eventTable,
} from "#src/database/drizzle/event.schema";

type Database = ApiDatabaseValue;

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
  totalPoints: increment(eventRankingTable.totalPoints),
  totalKills: increment(eventRankingTable.totalKills),
  totalTimeSeconds: increment(eventRankingTable.totalTimeSeconds),
  avgAfkPercentage: sql`floor(((${eventRankingTable.avgAfkPercentage} * ${eventRankingTable.totalKills} + ${excluded(eventRankingTable.avgAfkPercentage)} * ${excluded(eventRankingTable.totalKills)}) / (${eventRankingTable.totalKills} + ${excluded(eventRankingTable.totalKills)})) * 100 + 0.5) / 100`,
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

  function findRankings(eventId: string) {
    return run((database) =>
      database
        .select()
        .from(eventRankingTable)
        .where(eq(eventRankingTable.eventId, eventId)),
    );
  }

  function findRankingAdjustments(
    eventId: string,
    legacyKillPointsBefore: Date,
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
            eq(eventRankingTable.eventId, eventId),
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
            .select({ heroNpcName: eventHeroNpcTable.npcName })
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
              totalKills: 1,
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

  function findKillPointsForEvent(eventId: string) {
    return Effect.gen(function* () {
      const rows = yield* run((database) =>
        selectEventKillPoints(database).where(
          eq(eventHeroNpcTable.eventId, eventId),
        ),
      );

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

  function findWindowSummaries(killIds: string[]) {
    if (killIds.length === 0) return Effect.succeed([]);

    return run((database) =>
      database
        .select({
          killId: eventRespawnWindowSummaryTable.killId,
          windowOpenedAt: eventRespawnWindowSummaryTable.windowOpenedAt,
        })
        .from(eventRespawnWindowSummaryTable)
        .where(inArray(eventRespawnWindowSummaryTable.killId, killIds)),
    );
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
  ) {
    return run((database) =>
      database.transaction((transaction) =>
        Effect.gen(function* () {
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
        }),
      ),
    );
  }

  function findMaps(heroNpcId: string) {
    return run((database) =>
      database
        .select({ id: eventMapTable.id, mapName: eventMapTable.mapName })
        .from(eventMapTable)
        .where(eq(eventMapTable.heroNpcId, heroNpcId)),
    );
  }

  function findPresenceLogs(
    mapIds: string[],
    memberIds: number[] | undefined,
    since?: Date,
  ) {
    if (mapIds.length === 0) return Effect.succeed([]);

    return run((database) =>
      database
        .select()
        .from(eventPresenceLogTable)
        .where(
          and(
            inArray(eventPresenceLogTable.mapId, mapIds),
            memberIds
              ? inArray(eventPresenceLogTable.memberId, memberIds)
              : undefined,
            since
              ? or(
                  gte(eventPresenceLogTable.startedAt, since),
                  gte(eventPresenceLogTable.endedAt, since),
                  and(
                    isNull(eventPresenceLogTable.endedAt),
                    lte(eventPresenceLogTable.startedAt, since),
                  ),
                )
              : undefined,
          ),
        )
        .orderBy(
          asc(eventPresenceLogTable.memberId),
          asc(eventPresenceLogTable.startedAt),
        ),
    );
  }

  return {
    addKillToRankings,
    applyRecalculation,
    findAssignments,
    findEvent,
    findKillPointsForEvent,
    findMaps,
    findPresenceLogs,
    findRankingAdjustments,
    findRankings,
    findWindowSummaries,
  };
};

export type EventPointsStore = ReturnType<typeof makeEventPointsStore>;
