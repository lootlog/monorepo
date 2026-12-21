import { auditEventRows, recordEventAction } from "#src/events/event-audit";
import {
  activeTargetWindow,
  windowRevision,
  activeGuardHero,
} from "../kills/event-scoring-revision.js";
import { makeEventRespawnStore } from "#src/events/respawn/event-respawn.repository";
import { makeEventGapWrites } from "#src/events/monitoring/event-gap-writes";
import {
  adapterOperation,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import type { CanonicalRabbitEvent } from "@lootlog/protocol/rabbit/events";
import { eventMapScope } from "#src/events/event-scope-query";
import { makeEventReadInvalidator } from "#src/events/catalog/event-read-cache.service";
import { and, eq, isNull, inArray, sql, gt } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventScoringRevisionTable,
  eventWindowTable,
  eventMapCoverageGapTable as gaps,
  eventMapAssignmentHistoryTable,
  eventMapTable,
  eventMapToMemberTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import type { RedisService } from "#src/redis/redis.service";
import {
  InvalidRequestError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import type { EventTimersPort } from "#src/events/respawn/event-timers.port";
import { getEventHeroNpcId } from "@lootlog/domain/npc-identity";
import {
  getMapAssignmentAvailability,
  type MapAssignmentAvailability,
} from "@lootlog/domain/event-map-assignment";

const assignmentErrors: Record<
  Extract<MapAssignmentAvailability, { allowed: false }>["reason"],
  string
> = {
  NO_TIMER: "Cannot assign members without an active respawn window",
  OVERDUE: "Cannot assign members after the respawn window is overdue",
  TOO_EARLY: "Cannot assign members before the assignment window opens",
};

interface EventAssignmentPublisher {
  readonly publish: <
    Key extends
      | typeof RabbitRoutingKey.EVENT_MAP_STATUS_UPDATE
      | typeof RabbitRoutingKey.PRESENCE_CHECK_REQUEST,
  >(
    routingKey: Key,
    payload: CanonicalRabbitEvent<Key>,
  ) => Effect.Effect<void, unknown>;
}

export const makeEventMapAssignments = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "invalidateScopes">,
  timers: Pick<EventTimersPort, "getEventRespawnTimer">,
  publisher: EventAssignmentPublisher,
) => {
  const query = adapterOperation("events.assignments.drizzle");

  const bestEffort = (
    effect: Effect.Effect<void, unknown>,
    operation: string,
  ) =>
    effect.pipe(
      Effect.catch((error) =>
        Effect.logWarning("Failed to publish event assignment", {
          error,
          operation,
        }),
      ),
      withAdapterSpan(operation, "events.rabbitmq"),
    );

  const invalidate = makeEventReadInvalidator(redis);

  const scopedMap = (guildId: string, eventId: string, mapId: string) =>
    query(
      "events.assignments.scopedMap",
      database
        .select({
          map: eventMapTable,
          hero: activeGuardHero,
          event: eventTable,
        })
        .from(eventMapTable)
        .innerJoin(
          eventHeroNpcTable,
          eq(eventHeroNpcTable.id, eventMapTable.heroNpcId),
        )
        .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
        .leftJoin(eventWindowTable, activeTargetWindow)
        .leftJoin(eventScoringRevisionTable, windowRevision)
        .where(eventMapScope(guildId, eventId, mapId))
        .limit(1),
    ).pipe(Effect.map((rows) => rows[0] ?? null));

  type Tx = Parameters<Parameters<typeof database.transaction>[0]>[0];

  const activeAssignments = (
    tx: Tx | typeof database,
    guildId: string,
    mapId: string,
    memberId?: number,
  ) =>
    tx
      .select({
        id: eventMapToMemberTable.B,
        reconfirmBy: eventMapToMemberTable.reconfirmBy,
      })
      .from(eventMapToMemberTable)
      .innerJoin(
        memberTable,
        and(
          eq(memberTable.id, eventMapToMemberTable.B),
          eq(memberTable.active, true),
          eq(memberTable.guildId, guildId),
        ),
      )
      .where(
        and(
          eq(eventMapToMemberTable.A, mapId),
          memberId === undefined
            ? undefined
            : eq(eventMapToMemberTable.B, memberId),
        ),
      );

  const publishStatus = (
    guildId: string,
    eventId: string,
    mapId: string,
    heroNpcLvl: number | null,
  ) =>
    bestEffort(
      publisher.publish(RabbitRoutingKey.EVENT_MAP_STATUS_UPDATE, {
        guildId,
        eventId,
        mapId,
        heroNpcLvl,
      }),
      "events.assignments.publishStatus",
    );

  const lockMap = (transaction: Tx, id: string) =>
    transaction
      .select({ id: eventMapTable.id })
      .from(eventMapTable)
      .where(eq(eventMapTable.id, id))
      .for("update");

  return {
    publishStatus,
    clear: Effect.fn("clearEventHeroAssignments")(function* (
      guildId: string,
      eventId: string,
      heroId: string,
    ) {
      const now = new Date(yield* Clock.currentTimeMillis);

      const [target] = yield* query(
        "events.clear.target",
        database
          .select({ level: eventHeroNpcTable.npcLvl })
          .from(eventHeroNpcTable)
          .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
          .where(
            and(
              eq(eventTable.guildId, guildId),
              eq(eventTable.id, eventId),
              eq(eventHeroNpcTable.id, heroId),
            ),
          ),
      );

      if (!target) return yield* new ResourceNotFoundError("Hero not found");

      const changed = yield* query(
        "events.clear.batch",
        database.transaction((tx) =>
          Effect.gen(function* () {
            const maps = yield* tx
              .select({ id: eventMapTable.id })
              .from(eventMapTable)
              .where(eq(eventMapTable.heroNpcId, heroId))
              .orderBy(eventMapTable.id)
              .for("update");

            if (!maps.length) return [];

            const removed = yield* tx
              .delete(eventMapToMemberTable)
              .where(
                inArray(
                  eventMapToMemberTable.A,
                  maps.map((m) => m.id),
                ),
              )
              .returning({ id: eventMapToMemberTable.A });

            const ids = [...new Set(removed.map((m) => m.id))];

            if (!ids.length) return [];
            yield* tx
              .update(eventMapAssignmentHistoryTable)
              .set({ unassignedAt: now })
              .where(
                and(
                  inArray(eventMapAssignmentHistoryTable.mapId, ids),
                  isNull(eventMapAssignmentHistoryTable.unassignedAt),
                ),
              );
            yield* tx
              .update(gaps)
              .set({
                endedAt: now,
                durationSeconds: sql`greatest(0,round(extract(epoch from (${now.toISOString()}::timestamp - ${gaps.startedAt}))))`,
              })
              .where(and(inArray(gaps.mapId, ids), isNull(gaps.endedAt)));
            yield* tx.insert(gaps).values(
              ids.map((mapId) => ({
                id: Bun.randomUUIDv7(),
                heroNpcId: heroId,
                mapId,
                gapType: "UNASSIGNED" as const,
                startedAt: now,
              })),
            );

            yield* recordEventAction(tx, { heroId });

            return ids;
          }),
        ),
      );

      if (changed[0]) {
        yield* invalidate(guildId, eventId);
        yield* publishStatus(guildId, eventId, changed[0], target.level);
      }
    }),
    relief: Effect.fn("eventRelief")(function* (
      guildId: string,
      eventId: string,
      mapId: string,
      memberId: number,
      action: "request" | "cancel" | "accept",
      data: { toMemberId?: number; requestId?: string },
    ) {
      const scoped = yield* scopedMap(guildId, eventId, mapId);

      if (!scoped) return yield* new ResourceNotFoundError("Map not found");

      const changed = yield* query(
        "events.relief.transfer",
        database.transaction((tx) =>
          Effect.gen(function* () {
            yield* lockMap(tx, mapId);
            const now = new Date(yield* Clock.currentTimeMillis);

            const entries = yield* tx
              .select()
              .from(eventMapToMemberTable)
              .where(eq(eventMapToMemberTable.A, mapId))
              .for("update");

            const own = entries.find((entry) => entry.B === memberId);

            if (action === "request") {
              if (!own || memberId === data.toMemberId) return false;

              if (data.toMemberId !== undefined) {
                const [recipient] = yield* tx
                  .select({ id: memberTable.id })
                  .from(memberTable)
                  .where(
                    and(
                      eq(memberTable.id, data.toMemberId),
                      eq(memberTable.active, true),
                      eq(memberTable.guildId, guildId),
                    ),
                  );

                if (!recipient) return false;
              }

              yield* tx
                .update(eventMapToMemberTable)
                .set({
                  reliefId: Bun.randomUUIDv7(),
                  reliefTo: data.toMemberId ?? null,
                  reliefExpiresAt: new Date(now.getTime() + 15 * 60_000),
                })
                .where(
                  and(
                    eq(eventMapToMemberTable.A, mapId),
                    eq(eventMapToMemberTable.B, memberId),
                  ),
                );

              return true;
            }

            const source = entries.find(
              (entry) => entry.reliefId === data.requestId,
            );

            if (
              !source?.reliefId ||
              !source.reliefExpiresAt ||
              source.reliefExpiresAt <= now
            )
              return false;

            const identity = and(
              eq(eventMapToMemberTable.A, mapId),
              eq(eventMapToMemberTable.B, source.B),
            );

            const cleared = {
              reliefId: null,
              reliefTo: null,
              reliefExpiresAt: null,
            };

            if (action === "cancel") {
              if (source.B !== memberId && source.reliefTo !== memberId)
                return false;
              yield* tx
                .update(eventMapToMemberTable)
                .set(cleared)
                .where(identity);

              return true;
            }

            if (
              own ||
              (source.reliefTo !== null && source.reliefTo !== memberId)
            )
              return false;
            yield* tx
              .update(eventMapToMemberTable)
              .set({ ...cleared, B: memberId, reconfirmBy: null })
              .where(identity);
            yield* tx
              .update(eventMapAssignmentHistoryTable)
              .set({ unassignedAt: now })
              .where(
                and(
                  eq(eventMapAssignmentHistoryTable.mapId, mapId),
                  eq(eventMapAssignmentHistoryTable.memberId, source.B),
                  isNull(eventMapAssignmentHistoryTable.unassignedAt),
                ),
              );
            yield* tx.insert(eventMapAssignmentHistoryTable).values({
              id: Bun.randomUUIDv7(),
              mapId,
              memberId,
              heroNpcId: scoped.hero.id,
              acceptedRelief: true,
              assignedAt: now,
            });

            return true;
          }),
        ),
      );

      if (!changed)
        return yield* new InvalidRequestError("Relief request unavailable");
      yield* invalidate(guildId, eventId);
      yield* publishStatus(guildId, eventId, mapId, scoped.hero.npcLvl);
    }),
    assignMember: Effect.fn("assignEventMember")(function* (
      guild: { id: string },
      eventId: string,
      mapId: string,
      memberId: number,
    ) {
      const scoped = yield* scopedMap(guild.id, eventId, mapId);

      if (!scoped) return yield* new ResourceNotFoundError("Map not found");

      const [assigned] = yield* query(
        "events.assignments.current",
        activeAssignments(database, guild.id, mapId, memberId),
      );

      if (assigned) {
        if (!assigned.reconfirmBy) return;
        const now = new Date(yield* Clock.currentTimeMillis);

        const [confirmed] = yield* query(
          "events.assignments.confirm",
          auditEventRows(
            database,
            database
              .update(eventMapToMemberTable)
              .set({ reconfirmBy: null })
              .where(
                and(
                  eq(eventMapToMemberTable.A, mapId),
                  eq(eventMapToMemberTable.B, memberId),
                  gt(eventMapToMemberTable.reconfirmBy, now),
                ),
              )
              .returning({ id: eventMapToMemberTable.B }),
            scoped.hero.id,
          ),
        );

        if (!confirmed)
          return yield* new InvalidRequestError("Confirmation expired");
        yield* invalidate(guild.id, eventId);
        yield* publishStatus(guild.id, eventId, mapId, scoped.hero.npcLvl);

        return;
      }

      const memberRows = yield* query(
        "events.assignments.member",
        database
          .select({ id: memberTable.id })
          .from(memberTable)
          .where(
            and(
              eq(memberTable.id, memberId),
              eq(memberTable.guildId, guild.id),
              eq(memberTable.active, true),
            ),
          )
          .limit(1),
      );

      if (!memberRows[0])
        return yield* new ResourceNotFoundError("Member not found");

      const effectiveNpcId = getEventHeroNpcId(scoped.hero);

      if (scoped.hero.guardMode === "AUTOMATIC")
        return yield* new InvalidRequestError(
          "Automatic guard does not accept reservations",
        );

      const local = yield* query(
        "events.assignments.window",
        makeEventRespawnStore(database).findWindow(scoped.hero.id),
      );

      const timer = local
        ? local.closedAt || local.outcome
          ? null
          : local
        : yield* timers.getEventRespawnTimer({
            guildId: guild.id,
            world: scoped.event.world,
            npcId: effectiveNpcId,
            npcName: scoped.hero.npcName,
          });

      const now = new Date(yield* Clock.currentTimeMillis);

      const availability = getMapAssignmentAvailability({
        assignmentTimeoutMinutes: scoped.event.assignmentTimeoutMinutes,
        unscoredAfterMax: scoped.hero.expiryPolicy === "RESTART",
        signupOpensAt: scoped.event.signupOpensAt,
        now,
        timer,
      });

      if (!availability.allowed)
        return yield* new InvalidRequestError(
          assignmentErrors[availability.reason],
        );
      const cap = scoped.event.mapAssignmentCap;

      const result = yield* query(
        "events.assignments.assign.transaction",
        database.transaction((transaction) =>
          Effect.gen(function* () {
            yield* lockMap(transaction, mapId);

            const current = yield* activeAssignments(
              transaction,
              guild.id,
              mapId,
            );

            if (current.some((row) => row.id === memberId)) return "existing";

            if (cap && cap > 0 && current.length >= cap) return "full";
            yield* transaction
              .insert(eventMapToMemberTable)
              .values({ A: mapId, B: memberId })
              .onConflictDoNothing();

            const openAssignments = yield* transaction
              .select({ id: eventMapAssignmentHistoryTable.id })
              .from(eventMapAssignmentHistoryTable)
              .where(
                and(
                  eq(eventMapAssignmentHistoryTable.mapId, mapId),
                  eq(eventMapAssignmentHistoryTable.memberId, memberId),
                  isNull(eventMapAssignmentHistoryTable.unassignedAt),
                ),
              )
              .limit(1);

            if (!openAssignments[0])
              yield* transaction.insert(eventMapAssignmentHistoryTable).values({
                id: Bun.randomUUIDv7(),
                mapId,
                heroNpcId: scoped.hero.id,
                memberId,
                acceptedRelief: false,
                assignedAt: now,
              });

            yield* recordEventAction(transaction, { heroId: scoped.hero.id });

            if (current.length) return "added";
            const { closeGap, openGap } = makeEventGapWrites(transaction);
            yield* closeGap(mapId, "UNASSIGNED", now);
            yield* openGap(mapId, scoped.hero.id, "UNCOVERED", now);

            return "first";
          }),
        ),
      );

      if (result === "full")
        return yield* new InvalidRequestError("Map assignment limit reached");

      if (result === "first") {
        yield* bestEffort(
          publisher.publish(RabbitRoutingKey.PRESENCE_CHECK_REQUEST, {
            guildId: guild.id,
            mapName: scoped.map.mapName,
            world: scoped.event.world,
            mapId: scoped.map.mapId,
          }),
          "events.assignments.publishPresenceCheck",
        );
      }

      yield* invalidate(guild.id, eventId);
      yield* publishStatus(guild.id, eventId, mapId, scoped.hero.npcLvl);
    }),

    unassignMember: Effect.fn("unassignEventMember")(function* (
      guild: { id: string },
      eventId: string,
      mapId: string,
      memberId?: number,
    ) {
      const scoped = yield* scopedMap(guild.id, eventId, mapId);

      if (!scoped) return yield* new ResourceNotFoundError("Map not found");
      const now = new Date(yield* Clock.currentTimeMillis);
      yield* query(
        "events.assignments.unassign.transaction",
        database.transaction((transaction) =>
          Effect.gen(function* () {
            yield* lockMap(transaction, mapId);

            const removed = yield* transaction
              .delete(eventMapToMemberTable)
              .where(
                and(
                  eq(eventMapToMemberTable.A, mapId),
                  memberId === undefined
                    ? undefined
                    : eq(eventMapToMemberTable.B, memberId),
                ),
              )
              .returning({ id: eventMapToMemberTable.A });

            if (removed.length)
              yield* recordEventAction(transaction, { heroId: scoped.hero.id });
            yield* transaction
              .update(eventMapAssignmentHistoryTable)
              .set({ unassignedAt: now })
              .where(
                and(
                  eq(eventMapAssignmentHistoryTable.mapId, mapId),
                  memberId === undefined
                    ? undefined
                    : eq(eventMapAssignmentHistoryTable.memberId, memberId),
                  isNull(eventMapAssignmentHistoryTable.unassignedAt),
                ),
              );

            if (
              (yield* activeAssignments(transaction, guild.id, mapId).limit(1))
                .length
            )
              return;
            const { closeGap, openGap } = makeEventGapWrites(transaction);
            yield* openGap(mapId, scoped.hero.id, "UNASSIGNED", now);
            yield* closeGap(mapId, "UNCOVERED", now);
          }),
        ),
      );

      yield* invalidate(guild.id, eventId);
      yield* publishStatus(guild.id, eventId, mapId, scoped.hero.npcLvl);
    }),
  };
};

export type EventMapAssignments = ReturnType<typeof makeEventMapAssignments>;
