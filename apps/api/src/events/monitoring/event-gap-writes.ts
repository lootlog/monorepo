import { adapterOperation } from "@lootlog/instrumentation/operation";
import { and, eq, isNull, sql } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventMapCoverageGapTable,
  eventMapToMemberTable,
  eventPresenceLogTable,
  type eventHeroNpcTable,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";

type GapType = typeof eventMapCoverageGapTable.$inferSelect.gapType;

type Database = typeof ApiDatabase.Service;

export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export const closedGap = (endedAt: Date) => ({
  endedAt,
  durationSeconds: sql`greatest(0,round(extract(epoch from (${endedAt.toISOString()}::timestamp - ${eventMapCoverageGapTable.startedAt}))))`,
});

type GuardMode = typeof eventHeroNpcTable.$inferSelect.guardMode;

export const coversGuardedMap = (
  guardMode: GuardMode,
  assignedIds: ReadonlySet<number>,
  memberId: number,
  eligible: boolean,
) =>
  guardMode === "AUTOMATIC"
    ? eligible
    : assignedIds.has(memberId) && (guardMode === "ASSIGNED" || eligible);

export const makeEventGapWrites = (database: Database | Tx) => {
  const query = adapterOperation("events.gaps.drizzle");

  const findOpenGap = (mapId: string, gapType: GapType) =>
    query(
      "events.gaps.find",
      database
        .select({
          id: eventMapCoverageGapTable.id,
        })
        .from(eventMapCoverageGapTable)
        .where(
          and(
            eq(eventMapCoverageGapTable.mapId, mapId),
            eq(eventMapCoverageGapTable.gapType, gapType),
            isNull(eventMapCoverageGapTable.endedAt),
          ),
        )
        .limit(1)
        .pipe(Effect.map((rows) => rows[0] ?? null)),
    );

  const openGap = (
    mapId: string,
    heroNpcId: string,
    gapType: GapType,
    startedAt: Date,
  ) =>
    Effect.gen(function* () {
      if (yield* findOpenGap(mapId, gapType)) return false;
      yield* query(
        "events.gaps.open",
        database.insert(eventMapCoverageGapTable).values({
          id: Bun.randomUUIDv7(),
          mapId,
          heroNpcId,
          gapType,
          startedAt,
        }),
      );

      return true;
    });

  const closeGap = (mapId: string, gapType: GapType, endedAt: Date) =>
    Effect.gen(function* () {
      const gap = yield* findOpenGap(mapId, gapType);

      if (!gap) return false;
      yield* query(
        "events.gaps.close",
        database
          .update(eventMapCoverageGapTable)
          .set(closedGap(endedAt))
          .where(eq(eventMapCoverageGapTable.id, gap.id)),
      );

      return true;
    });

  const closeAllGapsForHero = Effect.fnUntraced(function* (
    heroNpcId: string,
    at?: Date,
  ) {
    const endedAt = at ?? new Date(yield* Clock.currentTimeMillis);
    yield* query(
      "events.gaps.closeAll",
      database
        .update(eventMapCoverageGapTable)
        .set(closedGap(endedAt))
        .where(
          and(
            eq(eventMapCoverageGapTable.heroNpcId, heroNpcId),
            isNull(eventMapCoverageGapTable.endedAt),
          ),
        ),
    );
  });

  const reconcileAssignedCoverage = Effect.fnUntraced(function* (
    mapId: string,
    hero: { id: string; guardMode: GuardMode },
    at: Date,
  ) {
    const assigned = yield* query(
      "events.gaps.assigned",
      database
        .select({ id: memberTable.id })
        .from(eventMapToMemberTable)
        .innerJoin(memberTable, eq(memberTable.id, eventMapToMemberTable.B))
        .where(
          and(eq(eventMapToMemberTable.A, mapId), eq(memberTable.active, true)),
        ),
    );

    if (!assigned.length) {
      yield* closeGap(mapId, "UNCOVERED", at);
      yield* openGap(mapId, hero.id, "UNASSIGNED", at);

      return;
    }

    const present = yield* query(
      "events.gaps.present",
      database
        .select({
          memberId: eventPresenceLogTable.memberId,
          eligible: eventPresenceLogTable.eligible,
        })
        .from(eventPresenceLogTable)
        .where(
          and(
            eq(eventPresenceLogTable.mapId, mapId),
            eq(eventPresenceLogTable.isAfk, false),
            isNull(eventPresenceLogTable.endedAt),
          ),
        ),
    );

    const assignedIds = new Set(assigned.map(({ id }) => id));
    yield* closeGap(mapId, "UNASSIGNED", at);

    if (
      present.some((row) =>
        coversGuardedMap(
          hero.guardMode,
          assignedIds,
          row.memberId,
          row.eligible,
        ),
      )
    )
      yield* closeGap(mapId, "UNCOVERED", at);
    else yield* openGap(mapId, hero.id, "UNCOVERED", at);
  });

  return { openGap, closeGap, closeAllGapsForHero, reconcileAssignedCoverage };
};
