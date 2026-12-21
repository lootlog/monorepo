import {
  DISCONNECT_GRACE_MS,
  recentMapPresence,
  reconcileDeparture,
} from "./event-presence-order.js";
import {
  activeTargetWindow,
  windowRevision,
  activeGuardHero,
} from "../kills/event-scoring-revision.js";
import { makeEventAssignmentExpiry } from "#src/events/monitoring/event-assignment-expiry";
import { makeEventGapWrites } from "#src/events/monitoring/event-gap-writes";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { activeEventCondition } from "#src/events/event-scope-query";
import { alias } from "drizzle-orm/pg-core";
import {
  and,
  notExists,
  isNotNull,
  eq,
  gt,
  inArray,
  isNull,
  or,
} from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import type { RedisLockManager } from "#src/redis/redlock";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventScoringRevisionTable,
  eventMapCoverageGapTable,
  eventMapTable,
  eventMapToMemberTable,
  eventPresenceLogTable,
  eventTable,
  eventWindowTable,
} from "#src/database/drizzle/event.schema";
import {
  memberTable,
  guildTable,
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import type { EventEmitter } from "#src/events/event-emitter";
import type { EventReadCache } from "#src/events/catalog/event-read-cache.service";
import { isEventActiveAt } from "#src/events/monitoring/event-activity";
import type { EventTimersPort } from "#src/events/respawn/event-timers.port";
import { getEventHeroNpcId } from "@lootlog/domain/npc-identity";
import {
  guildRoleColumns,
  guildAccessById,
} from "#src/members/member-access-query";
import {
  canViewEventHero,
  isGuardLevelEligible,
} from "@lootlog/domain/event-hero-visibility";
import {
  AccessRequirement,
  createAccessPolicy,
} from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import type { PresenceCoverageScope } from "@lootlog/protocol/rabbit/events";

type CoverageScope = typeof PresenceCoverageScope.Type;

const EventMapWindows = Schema.Array(
  Schema.Struct({
    mapName: Schema.String,
    mapId: Schema.Int,
    world: Schema.String,
    startsAt: Schema.NullOr(Schema.Date),
    endsAt: Schema.NullOr(Schema.Date),
    createdAt: Schema.Date,
  }),
);

export const makeEventPresenceTracking = (
  database: typeof ApiDatabase.Service,
  timers: EventTimersPort,
  redlock: RedisLockManager,
  publisher: EventEmitter,
  readCache: Pick<
    EventReadCache,
    "getGuildEntry" | "getOrSet" | "invalidateEvent"
  >,
) => {
  const query = <A, E>(operation: string, effect: Effect.Effect<A, E>) =>
    effect.pipe(withAdapterSpan(operation, "events.presence.drizzle"));

  const { openGap, closeGap } = makeEventGapWrites(database);

  const openUnassignedGap = (
    mapId: string,
    heroNpcId: string,
    startedAt: Date,
  ) => openGap(mapId, heroNpcId, "UNASSIGNED", startedAt);

  const closeAllGapsForHero = (heroNpcId: string) =>
    Effect.gen(function* () {
      const gaps = yield* query(
        "events.presence.gap.listOpen",
        database
          .select()
          .from(eventMapCoverageGapTable)
          .where(
            and(
              eq(eventMapCoverageGapTable.heroNpcId, heroNpcId),
              isNull(eventMapCoverageGapTable.endedAt),
            ),
          ),
      );

      const endedAt = new Date(yield* Clock.currentTimeMillis);
      yield* query(
        "events.presence.gap.closeAll",
        database.transaction((transaction) =>
          Effect.forEach(
            gaps,
            (gap) =>
              transaction
                .update(eventMapCoverageGapTable)
                .set({
                  endedAt,
                  durationSeconds: Math.round(
                    (endedAt.getTime() - gap.startedAt.getTime()) / 1000,
                  ),
                })
                .where(eq(eventMapCoverageGapTable.id, gap.id)),
            { discard: true },
          ),
        ),
      );
    });

  const hasActiveEventMap = (
    guildId: string,
    mapName: string,
    scope?: CoverageScope,
  ) =>
    Effect.gen(function* () {
      const referenceTime = new Date(yield* Clock.currentTimeMillis);

      const windows = yield* readCache.getOrSet(
        readCache.getGuildEntry(guildId, "presence-event-maps-v2"),
        EventMapWindows,
        () =>
          query(
            "events.presence.eventMaps",
            database
              .selectDistinct({
                mapName: eventMapTable.mapName,
                mapId: eventMapTable.mapId,
                world: eventTable.world,
                startsAt: eventTable.startsAt,
                endsAt: eventTable.endsAt,
                createdAt: eventTable.createdAt,
              })
              .from(eventMapTable)
              .innerJoin(
                eventHeroNpcTable,
                eq(eventHeroNpcTable.id, eventMapTable.heroNpcId),
              )
              .innerJoin(
                eventTable,
                eq(eventTable.id, eventHeroNpcTable.eventId),
              )
              .where(
                and(
                  eq(eventTable.guildId, guildId),
                  isNull(eventHeroNpcTable.retiredAt),
                  isNull(eventMapTable.retiredAt),
                  eq(eventTable.status, "PUBLISHED"),
                  or(
                    isNull(eventTable.endsAt),
                    gt(eventTable.endsAt, referenceTime),
                  ),
                ),
              ),
          ),
      );

      return windows.some(
        (window) =>
          (scope
            ? window.world === scope.world && window.mapId === scope.mapId
            : window.mapName === mapName) &&
          isEventActiveAt(window, referenceTime),
      );
    });

  const history = alias(eventWindowTable, "history");

  const handleInternal = Effect.fn("events.presence.handle")(function* (
    guildId: string,
    mapName: string,
    discordId: string,
    hasPlayer: boolean,
    isAfk: boolean,
    scope?: CoverageScope,
  ) {
    const referenceTime = new Date(yield* Clock.currentTimeMillis);

    const [memberRows, mapRows] = yield* Effect.all(
      [
        query(
          "events.presence.member",
          database
            .select({
              id: memberTable.id,
              active: memberTable.active,
              globalUserId: memberTable.globalUserId,
              guildId: guildTable.id,
              ownerId: guildTable.ownerId,
              role: guildRoleColumns,
            })
            .from(memberTable)
            .innerJoin(guildTable, eq(memberTable.guildId, guildTable.id))
            .leftJoin(
              memberToRoleTable,
              eq(memberToRoleTable.A, memberTable.id),
            )
            .leftJoin(roleTable, eq(roleTable.id, memberToRoleTable.B))
            .where(
              and(
                eq(memberTable.guildId, guildId),
                eq(memberTable.userId, discordId),
              ),
            ),
        ),
        query(
          "events.presence.maps",
          database
            .select({
              map: eventMapTable,
              hero: activeGuardHero,
              event: { id: eventTable.id, world: eventTable.world },
              localWindow: eventWindowTable.openedAt,
            })
            .from(eventMapTable)
            .innerJoin(
              eventHeroNpcTable,
              eq(eventHeroNpcTable.id, eventMapTable.heroNpcId),
            )
            .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
            .leftJoin(eventWindowTable, activeTargetWindow)
            .leftJoin(eventScoringRevisionTable, windowRevision)
            .where(
              and(
                scope
                  ? and(
                      eq(eventMapTable.mapId, scope.mapId),
                      eq(eventTable.world, scope.world),
                    )
                  : and(
                      eq(eventMapTable.mapName, mapName),
                      eq(activeGuardHero.guardMode, "ASSIGNED"),
                    ),
                eq(eventTable.guildId, guildId),
                isNull(eventHeroNpcTable.retiredAt),
                isNull(eventMapTable.retiredAt),
                activeEventCondition(referenceTime),
                or(
                  isNotNull(eventWindowTable.id),
                  notExists(
                    database
                      .select({ id: history.id })
                      .from(history)
                      .where(eq(history.heroNpcId, eventHeroNpcTable.id)),
                  ),
                ),
              ),
            ),
        ),
      ],
      { concurrency: "unbounded" },
    );

    const member = memberRows[0];

    if (!member || mapRows.length === 0) return;
    const access = guildAccessById(memberRows, discordId).get(guildId);

    const policy =
      access && createAccessPolicy({ capabilities: access.capabilities });

    const canParticipate =
      policy?.allowsAny(AccessRequirement.READ_EVENTS) &&
      policy.allows(Capability.LOOTLOG_EVENTS_WRITE);

    const changedAt = scope
      ? new Date(Math.min(scope.observedAt, referenceTime.getTime()))
      : referenceTime;

    const mapIds = mapRows.map(({ map }) => map.id);

    const sharedTimerCandidates = mapRows.filter((row) => !row.localWindow);

    const [assignmentRows, activeRows, hasTimer] = yield* Effect.all(
      [
        query(
          "events.presence.assignments",
          database
            .select({
              mapId: eventMapToMemberTable.A,
              active: memberTable.active,
              memberId: memberTable.id,
            })
            .from(eventMapToMemberTable)
            .innerJoin(memberTable, eq(memberTable.id, eventMapToMemberTable.B))
            .where(inArray(eventMapToMemberTable.A, mapIds)),
        ),
        query(
          "events.presence.active",
          recentMapPresence(database, mapIds, member.id, changedAt, scope),
        ),
        sharedTimerCandidates.length
          ? timers.hasEventRespawnTimers(
              sharedTimerCandidates.map(({ hero, event }) => ({
                guildId,
                world: event.world,
                npcId: getEventHeroNpcId(hero),
                npcName: hero.npcName,
              })),
            )
          : Effect.succeed([]),
      ],
      { concurrency: "unbounded" },
    );

    const participationFor = (hero: typeof eventHeroNpcTable.$inferSelect) => {
      const authorized = scope
        ? Boolean(
            member.globalUserId === scope.userId &&
            canParticipate &&
            access &&
            canViewEventHero(hero, access.roles, access.capabilities),
          )
        : member.globalUserId !== null && hero.guardMode === "ASSIGNED";

      const eligible = Boolean(
        scope &&
        authorized &&
        isGuardLevelEligible(
          hero,
          scope.characterLevel,
          scope.dropDestroyLevel,
        ),
      );

      const present = hasPlayer && member.active && authorized;

      return { present, eligible, authorized };
    };

    const resolveCoverage = (
      hero: typeof eventHeroNpcTable.$inferSelect,
      localWindow: Date | null,
      latest?: typeof eventPresenceLogTable.$inferSelect,
    ) => {
      const { present, eligible, authorized } = participationFor(hero);

      const at =
        localWindow && localWindow > changedAt ? localWindow : changedAt;

      const stale =
        scope &&
        latest &&
        (latest.startedAt > at || (latest.endedAt && latest.endedAt >= at));

      const unchanged =
        latest &&
        present &&
        !latest.endedAt &&
        latest.isAfk === isAfk &&
        latest.eligible === eligible &&
        latest.characterId === (scope?.characterId ?? null) &&
        latest.characterLevel === (scope?.characterLevel ?? null);

      return { at, unchanged, eligible, present, stale, authorized };
    };

    const tracked = new Set(
      sharedTimerCandidates.filter((_, index) => hasTimer[index]),
    );

    const logsByMap = Map.groupBy(activeRows, (row) => row.mapId);
    const assignmentsByMap = Map.groupBy(assignmentRows, (row) => row.mapId);

    yield* Effect.forEach(
      mapRows.filter(
        (row) => !hasPlayer || row.localWindow || tracked.has(row),
      ),
      ({ map, hero, event, localWindow }) =>
        Effect.gen(function* () {
          const logs = logsByMap.get(map.id) ?? [];

          const sameSession = (
            row: typeof eventPresenceLogTable.$inferSelect,
          ) =>
            row.memberId === member.id &&
            row.sessionId === (scope?.sessionId ?? null);

          const latest = logs.find(
            (row) =>
              sameSession(row) && (!row.endedAt || row.endedAt >= changedAt),
          );

          const { at, eligible, present, unchanged, stale, authorized } =
            resolveCoverage(hero, localWindow, latest);

          if (stale || (!present && !latest)) {
            if (
              scope &&
              authorized &&
              localWindow &&
              changedAt >= localWindow &&
              !logs.some(
                (row) =>
                  row !== latest &&
                  sameSession(row) &&
                  (!row.endedAt || row.endedAt >= changedAt),
              )
            )
              yield* reconcileDeparture(
                database,
                scope,
                map.id,
                member.id,
                at,
                present,
                eligible,
                isAfk,
                latest,
              );

            return;
          }

          if (!unchanged)
            yield* query(
              "events.presence.transition",
              database.transaction((transaction) =>
                Effect.gen(function* () {
                  if (latest && !latest.endedAt)
                    yield* transaction
                      .update(eventPresenceLogTable)
                      .set({
                        endedAt: at,
                        disconnected: scope?.disconnected === true,
                      })
                      .where(eq(eventPresenceLogTable.id, latest.id));

                  const previous = logs.find(
                    (row) =>
                      row.memberId === member.id &&
                      row.characterId === scope?.characterId,
                  );

                  if (
                    present &&
                    eligible &&
                    !isAfk &&
                    previous?.disconnected &&
                    previous.eligible &&
                    !previous.isAfk &&
                    previous.endedAt &&
                    previous.endedAt < at &&
                    previous.endedAt.getTime() >=
                      at.getTime() - DISCONNECT_GRACE_MS &&
                    (!localWindow || previous.startedAt >= localWindow)
                  )
                    yield* transaction
                      .update(eventPresenceLogTable)
                      .set({ endedAt: at, disconnected: false })
                      .where(
                        and(
                          eq(eventPresenceLogTable.id, previous.id),
                          eq(eventPresenceLogTable.disconnected, true),
                        ),
                      );

                  if (present)
                    yield* transaction
                      .insert(eventPresenceLogTable)
                      .values({
                        id: Bun.randomUUIDv7(),
                        mapId: map.id,
                        memberId: member.id,
                        isAfk,
                        eligible,
                        sessionId: scope?.sessionId,
                        characterId: scope?.characterId,
                        characterLevel: scope?.characterLevel,
                        startedAt: at,
                      })
                      .onConflictDoNothing();
                }),
              ),
            );

          yield* Effect.gen(function* () {
            const automatic = hero.guardMode === "AUTOMATIC";

            const mapAssignments = assignmentsByMap.get(map.id) ?? [];

            const assignedIds = new Set(
              mapAssignments
                .filter((row) => row.active)
                .map((row) => row.memberId),
            );

            if (!automatic && !mapAssignments.length) return;

            const covers = (id: number, eligible: boolean) =>
              automatic
                ? eligible
                : assignedIds.has(id) &&
                  (hero.guardMode === "ASSIGNED" || eligible);

            const covered =
              Boolean(present && !isAfk && covers(member.id, eligible)) ||
              logs.some(
                (row) =>
                  !row.endedAt &&
                  !sameSession(row) &&
                  !row.isAfk &&
                  covers(row.memberId, row.eligible),
              );

            const assigned = automatic || assignedIds.size > 0;

            const uncoveredChanged =
              assigned && !covered
                ? yield* openGap(map.id, hero.id, "UNCOVERED", at)
                : yield* closeGap(map.id, "UNCOVERED", at);

            const unassignedChanged = automatic
              ? yield* closeGap(map.id, "UNASSIGNED", at)
              : !assigned && (yield* openUnassignedGap(map.id, hero.id, at));

            if (uncoveredChanged || unassignedChanged) {
              yield* readCache.invalidateEvent(guildId, event.id);
            }

            if (unchanged && !uncoveredChanged && !unassignedChanged) return;
            yield* publisher.emit(RabbitRoutingKey.EVENT_MAP_STATUS_UPDATE, {
              guildId,
              eventId: event.id,
              mapId: map.id,
              heroNpcLvl: hero.npcLvl,
              reason: "presence",
            });
          });
        }),
      { concurrency: 4, discard: true },
    );
  });

  return {
    expireAssignments: makeEventAssignmentExpiry(
      database,
      publisher,
      readCache,
    ),
    closeAllGapsForHero,
    openUnassignedGap,
    handlePlayerPresenceChange(
      guildId: string,
      mapName: string,
      discordId: string,
      hasPlayer: boolean,
      isAfk = false,
      scope?: CoverageScope,
    ) {
      const lockKey = `presence:lock:${guildId}:${scope ? scope.world + ":" + scope.mapId : mapName}`;

      return Effect.gen(function* () {
        if (!(yield* hasActiveEventMap(guildId, mapName, scope))) return;

        yield* redlock
          .using(
            [lockKey],
            5_000,
            handleInternal(
              guildId,
              mapName,
              discordId,
              hasPlayer,
              isAfk,
              scope,
            ),
          )
          .pipe(withAdapterSpan("events.presence.lock", "events.redlock"));
      });
    },
  };
};

export type EventPresenceTracking = ReturnType<
  typeof makeEventPresenceTracking
>;
