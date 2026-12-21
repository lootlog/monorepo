import { makeEventGapWrites } from "#src/events/monitoring/event-gap-writes";
import { and, lte, eq, inArray, isNull, notExists, gt, or } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventMapTable,
  eventMapAssignmentHistoryTable,
  eventMapToMemberTable,
  eventTable,
  eventWindowTable as windows,
} from "#src/database/drizzle/event.schema";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import type { EventEmitter } from "#src/events/event-emitter";
import type { EventReadCache } from "#src/events/catalog/event-read-cache.service";

type Tx = Parameters<Parameters<typeof ApiDatabase.Service.transaction>[0]>[0];

const expireScoredAssignments = Effect.fn("events.assignments.restart")(
  function* (tx: Tx, now: Date) {
    const due = yield* tx
      .select({
        id: windows.id,
        heroId: windows.heroNpcId,
        end: windows.maxSpawnTime,
      })
      .from(windows)
      .innerJoin(eventHeroNpcTable, eq(eventHeroNpcTable.id, windows.heroNpcId))
      .where(
        and(
          isNull(windows.closedAt),
          isNull(windows.outcome),
          isNull(windows.expiryAppliedAt),
          lte(windows.maxSpawnTime, now),
          eq(eventHeroNpcTable.expiryPolicy, "RESTART"),
        ),
      )
      .orderBy(windows.maxSpawnTime, windows.id)
      .limit(20)
      .for("update", { of: windows, skipLocked: true });

    const assignment = eventMapToMemberTable;
    const history = eventMapAssignmentHistoryTable;

    for (const row of due) {
      const maps = yield* tx
        .select({ id: eventMapTable.id })
        .from(eventMapTable)
        .where(
          and(
            eq(eventMapTable.heroNpcId, row.heroId),
            isNull(eventMapTable.retiredAt),
          ),
        )
        .orderBy(eventMapTable.id)
        .for("update");

      if (maps.length) {
        yield* tx
          .update(assignment)
          .set({ reconfirmBy: row.end })
          .where(
            and(
              inArray(
                assignment.A,
                maps.map((map) => map.id),
              ),
              or(
                isNull(assignment.reconfirmBy),
                gt(assignment.reconfirmBy, row.end),
              ),
              notExists(
                tx
                  .select({ id: history.id })
                  .from(history)
                  .where(
                    and(
                      eq(history.mapId, assignment.A),
                      eq(history.memberId, assignment.B),
                      isNull(history.unassignedAt),
                      gt(history.assignedAt, row.end),
                    ),
                  ),
              ),
            ),
          );
      }

      yield* tx
        .update(windows)
        .set({ expiryAppliedAt: now })
        .where(eq(windows.id, row.id));
    }
  },
);

export const makeEventAssignmentExpiry = (
  database: typeof ApiDatabase.Service,
  publisher: EventEmitter,
  readCache: Pick<EventReadCache, "invalidateEvent">,
) =>
  Effect.fn("events.assignments.expire")(function* () {
    const now = new Date(yield* Clock.currentTimeMillis);
    const assignment = eventMapToMemberTable;
    const timeline = eventMapAssignmentHistoryTable;

    const expired = yield* database.transaction((tx) =>
      Effect.gen(function* () {
        yield* expireScoredAssignments(tx, now);

        const due = yield* tx
          .select({
            mapId: eventMapTable.id,
            heroId: eventHeroNpcTable.id,
            heroNpcLvl: eventHeroNpcTable.npcLvl,
            eventId: eventTable.id,
            guildId: eventTable.guildId,
          })
          .from(eventMapTable)
          .innerJoin(
            eventHeroNpcTable,
            eq(eventHeroNpcTable.id, eventMapTable.heroNpcId),
          )
          .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
          .where(
            and(
              isNull(eventHeroNpcTable.retiredAt),
              isNull(eventMapTable.retiredAt),
              inArray(
                eventMapTable.id,
                tx
                  .select({ id: assignment.A })
                  .from(assignment)
                  .where(lte(assignment.reconfirmBy, now)),
              ),
            ),
          )
          .orderBy(eventMapTable.id)
          .limit(100)
          .for("update", { of: eventMapTable, skipLocked: true });

        const updates = [];

        for (const row of due) {
          const removed = yield* tx
            .delete(assignment)
            .where(
              and(
                eq(assignment.A, row.mapId),
                lte(assignment.reconfirmBy, now),
              ),
            )
            .returning();

          if (!removed.length) continue;
          let deadline = 0;

          for (const member of removed) {
            if (!member.reconfirmBy) continue;
            deadline = Math.max(deadline, member.reconfirmBy.getTime());
            yield* tx
              .update(timeline)
              .set({ unassignedAt: member.reconfirmBy })
              .where(
                and(
                  eq(timeline.mapId, row.mapId),
                  eq(timeline.memberId, member.B),
                  lte(timeline.assignedAt, member.reconfirmBy),
                  isNull(timeline.unassignedAt),
                ),
              );
          }

          const remaining = yield* tx
            .select({ id: assignment.B })
            .from(assignment)
            .where(eq(assignment.A, row.mapId))
            .limit(1);

          if (!remaining.length) {
            const gaps = makeEventGapWrites(tx);
            yield* gaps.closeGap(row.mapId, "UNCOVERED", new Date(deadline));
            yield* gaps.openGap(
              row.mapId,
              row.heroId,
              "UNASSIGNED",
              new Date(deadline),
            );
          }

          updates.push(row);
        }

        return updates;
      }),
    );

    for (const { guildId, eventId, mapId, heroNpcLvl } of expired) {
      yield* readCache.invalidateEvent(guildId, eventId);
      yield* publisher.emit(RabbitRoutingKey.EVENT_MAP_STATUS_UPDATE, {
        guildId,
        eventId,
        mapId,
        heroNpcLvl,
      });
    }
  });
