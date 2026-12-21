import { adapterOperation } from "@lootlog/instrumentation/operation";
import {
  and,
  countDistinct,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable as heroes,
  eventMapCoverageGapTable as gaps,
  eventMapTable as maps,
  eventMapToMemberTable as assignments,
  eventRankingTable as ranking,
  eventWindowTable as windows,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { activeTargetWindow } from "../kills/event-scoring-revision.js";
import type { EventListItemResponse } from "./event-response.schema.js";

const query = adapterOperation("events.catalog.drizzle");

export const withEventCardStats = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  events: ReadonlyArray<typeof EventListItemResponse.Type>,
  viewerId?: number,
) {
  if (viewerId === undefined) return events;
  const included = events.filter((event) => event.active);

  if (!included.length) return events;
  const now = new Date(yield* Clock.currentTimeMillis);

  const visible = and(
    isNull(heroes.retiredAt),
    inArray(
      heroes.id,
      included.flatMap((event) => event.heroNpcs.map((hero) => hero.id)),
    ),
  );

  const ranked = database
    .select({
      eventId: heroes.eventId,
      memberId: ranking.memberId,
      place:
        sql<number>`rank() over (partition by ${heroes.eventId} order by sum(${ranking.totalPoints}) desc)`
          .mapWith(Number)
          .as("place"),
    })
    .from(heroes)
    .innerJoin(
      ranking,
      and(
        eq(heroes.eventId, ranking.eventId),
        eq(heroes.npcName, ranking.heroNpcName),
      ),
    )
    .where(visible)
    .groupBy(heroes.eventId, ranking.memberId)
    .as("ranked");

  const [coverage, assigned, places] = yield* Effect.all(
    [
      query(
        "events.cards.coverage",
        database
          .select({
            eventId: heroes.eventId,
            activeWindows: countDistinct(windows.id),
            gapCount: countDistinct(gaps.mapId),
          })
          .from(heroes)
          .innerJoin(windows, activeTargetWindow)
          .leftJoin(
            maps,
            and(eq(maps.heroNpcId, heroes.id), isNull(maps.retiredAt)),
          )
          .leftJoin(
            gaps,
            and(
              eq(gaps.heroNpcId, heroes.id),
              eq(gaps.mapId, maps.id),
              isNull(gaps.endedAt),
            ),
          )
          .where(
            and(
              visible,
              lte(windows.minSpawnTime, now),
              gte(windows.maxSpawnTime, now),
            ),
          )
          .groupBy(heroes.eventId),
      ),
      query(
        "events.cards.assignments",
        database
          .select({
            eventId: heroes.eventId,
            memberCount: countDistinct(assignments.B),
          })
          .from(heroes)
          .innerJoin(maps, eq(maps.heroNpcId, heroes.id))
          .innerJoin(assignments, eq(assignments.A, maps.id))
          .innerJoin(memberTable, eq(memberTable.id, assignments.B))
          .where(
            and(
              visible,
              isNull(maps.retiredAt),
              eq(memberTable.active, true),
              or(
                isNull(assignments.reconfirmBy),
                gt(assignments.reconfirmBy, now),
              ),
            ),
          )
          .groupBy(heroes.eventId),
      ),
      query(
        "events.cards.rank",
        database.select().from(ranked).where(eq(ranked.memberId, viewerId)),
      ),
    ],
    { concurrency: 3 },
  );

  const coverageByEvent = new Map(coverage.map((row) => [row.eventId, row]));

  const countByEvent = new Map(
    assigned.map((row) => [row.eventId, row.memberCount]),
  );

  const placeByEvent = new Map(places.map((row) => [row.eventId, row.place]));

  return events.map((event) => {
    if (!event.active) return event;
    const stats = coverageByEvent.get(event.id);

    return {
      ...event,
      activeWindows: stats?.activeWindows ?? 0,
      gapCount: stats?.gapCount ?? 0,
      memberCount: countByEvent.get(event.id) ?? 0,
      myPlace: placeByEvent.get(event.id) ?? null,
    };
  });
});
