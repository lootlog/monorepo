import { adapterOperation } from "@lootlog/instrumentation/operation";
import { and, eq, isNull } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { eventMapCoverageGapTable } from "#src/database/drizzle/event.schema";

type GapType = typeof eventMapCoverageGapTable.$inferSelect.gapType;

type Database = typeof ApiDatabase.Service;

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export const makeEventGapWrites = (database: Database | Tx) => {
  const query = adapterOperation("events.gaps.drizzle");

  const findOpenGap = (mapId: string, gapType: GapType) =>
    query(
      "events.gaps.find",
      database
        .select({
          id: eventMapCoverageGapTable.id,
          startedAt: eventMapCoverageGapTable.startedAt,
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
          .set({
            endedAt,
            durationSeconds: Math.round(
              (endedAt.getTime() - gap.startedAt.getTime()) / 1000,
            ),
          })
          .where(eq(eventMapCoverageGapTable.id, gap.id)),
      );

      return true;
    });

  return { openGap, closeGap };
};
