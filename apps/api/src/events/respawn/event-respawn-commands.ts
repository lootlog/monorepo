import { makeEventGapWrites } from "#src/events/monitoring/event-gap-writes";
import { recordEventAction } from "#src/events/event-audit";
import {
  adapterOperation,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import { queryEventHero } from "#src/events/event-scope-query";
import { eventReadCacheScope } from "#src/events/catalog/event-read-cache.service";
import type { CanonicalRabbitEvent } from "@lootlog/protocol/rabbit/events";
import { and, eq, isNull, inArray, or, gt } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventHeroKillTable as settlements,
  eventMapCoverageGapTable as gaps,
  eventWindowTable as windows,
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
import type {
  CloseRespawnWindowRequest,
  OpenRespawnWindowRequest,
} from "#src/contracts/events/schemas";
import type { EventTimersPort } from "#src/events/respawn/event-timers.port";
import { getEventHeroNpcId } from "@lootlog/domain/npc-identity";

export interface EventRespawnPublisher {
  readonly publish: <
    Key extends
      | typeof RabbitRoutingKey.PRESENCE_CHECK_REQUEST
      | typeof RabbitRoutingKey.EVENT_RESPAWN_WINDOW_CLOSED
      | typeof RabbitRoutingKey.EVENT_RESPAWN_WINDOW_OPENED,
  >(
    routingKey: Key,
    payload: CanonicalRabbitEvent<Key>,
  ) => Effect.Effect<void, unknown>;
}

export interface EventManualKillRecorder {
  readonly record: (input: {
    readonly guildId: string;
    readonly hero: typeof eventHeroNpcTable.$inferSelect;
    readonly event: typeof eventTable.$inferSelect;
    readonly settlement: {
      windowId: string;
      outcome: "KILL" | "EFFORT";
      resolvedBy: number;
      reason?: string;
      killedAt?: Date;
      afterCommit?: (effect: Effect.Effect<void>) => void;
    };
    readonly timer: {
      readonly minSpawnTime: Date;
      readonly maxSpawnTime: Date;
      readonly createdById: number | null;
      readonly windowOpenedAt: Date | null;
    };
  }) => Effect.Effect<void, unknown>;
}

function validateSettlement(
  data: CloseRespawnWindowRequest,
  policy: "BOTH" | "KILL" | "EFFORT",
) {
  if (policy !== "BOTH" && policy !== (data.effortOnly ? "EFFORT" : "KILL"))
    return new InvalidRequestError(
      "Manual settlement disabled for this outcome",
    );

  if (data.effortOnly && data.killedAt)
    return new InvalidRequestError("Effort must cover the full window");

  if ((data.effortOnly || data.killedAt) && !data.reason?.trim())
    return new InvalidRequestError("Reason required");

  if (
    data.createNewWindow &&
    (!data.newMinSpawnTime ||
      !data.newMaxSpawnTime ||
      new Date(data.newMinSpawnTime) >= new Date(data.newMaxSpawnTime))
  )
    return new InvalidRequestError("Invalid replacement bounds");

  return null;
}

const settlementTime = Effect.fnUntraced(function* (
  data: CloseRespawnWindowRequest,
  window: typeof windows.$inferSelect,
  startsAt: Date | null,
) {
  if (
    window.outcome === "REVIEW" &&
    (data.createNewWindow || data.updateSharedTimer)
  )
    return yield* new InvalidRequestError(
      "Review cannot replace current timer",
    );
  const now = new Date(yield* Clock.currentTimeMillis);
  const killedAt = data.killedAt ? new Date(data.killedAt) : now;

  if (
    killedAt > now ||
    (startsAt && killedAt < startsAt) ||
    killedAt < window.minSpawnTime ||
    (data.effortOnly && now < window.maxSpawnTime)
  )
    return yield* new InvalidRequestError("Invalid settlement time");

  return killedAt;
});

export const makeEventRespawnCommands = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "invalidateScopes">,
  timers: EventTimersPort,
  publisher: EventRespawnPublisher,
  manualKill: EventManualKillRecorder,
) => {
  const query = adapterOperation("events.respawn.drizzle");

  const bestEffort = (
    operation: string,
    effect: Effect.Effect<void, unknown>,
  ) =>
    effect.pipe(
      Effect.catch((error) =>
        Effect.logWarning("Event respawn side effect failed", {
          error,
          operation,
        }),
      ),
      withAdapterSpan(operation, "events.respawn"),
    );

  const invalidate = (guildId: string, eventId: string) =>
    Effect.forEach(
      [
        eventReadCacheScope(guildId, "guild"),
        eventReadCacheScope(guildId, eventId),
      ],
      (scope) =>
        bestEffort("events.respawn.cache", redis.invalidateScopes(scope)),
      { concurrency: "unbounded", discard: true },
    );

  const publish = <
    Key extends
      | typeof RabbitRoutingKey.PRESENCE_CHECK_REQUEST
      | typeof RabbitRoutingKey.EVENT_RESPAWN_WINDOW_CLOSED
      | typeof RabbitRoutingKey.EVENT_RESPAWN_WINDOW_OPENED,
  >(
    routingKey: Key,
    payload: CanonicalRabbitEvent<Key>,
  ) =>
    bestEffort(
      "events.respawn.publish",
      publisher.publish(routingKey, payload),
    );

  type AfterCommit = (effect: Effect.Effect<void, unknown>) => void;

  const atomic = <A, E>(
    guildId: string,
    eventId: string,
    write: (afterCommit: AfterCommit) => Effect.Effect<A, E>,
  ) =>
    Effect.gen(function* () {
      const effects: Effect.Effect<void, unknown>[] = [];

      const result = yield* database.transaction((tx) =>
        Effect.gen(function* () {
          const [event] = yield* tx
            .select({ id: eventTable.id })
            .from(eventTable)
            .where(
              and(eq(eventTable.guildId, guildId), eq(eventTable.id, eventId)),
            )
            .for("share");

          if (!event)
            return yield* new ResourceNotFoundError("Event not found");

          const value = yield* write((effect) => {
            effects.push(effect);
          });

          yield* recordEventAction(tx);

          return value;
        }),
      );

      yield* invalidate(guildId, eventId);
      yield* Effect.forEach(
        effects,
        (effect) => bestEffort("events.respawn.afterCommit", effect),
        { discard: true },
      );

      return result;
    });

  const persistOpen = Effect.fnUntraced(function* (
    afterCommit: AfterCommit,
    guild: { id: string },
    eventId: string,
    heroId: string,
    data: OpenRespawnWindowRequest,
    actorMemberId: number,
    visible: (hero: typeof eventHeroNpcTable.$inferSelect) => boolean,
  ) {
    const targets = [
      ...new Set([heroId, ...(data.additionalHeroIds ?? [])]),
    ].toSorted();

    if (targets.length > 1 && data.updateSharedTimer)
      return yield* new InvalidRequestError(
        "Batch opening supports local windows only",
      );

    const heroRows = yield* query(
      "events.respawn.open.targets",
      database
        .select({ hero: eventHeroNpcTable, event: eventTable })
        .from(eventHeroNpcTable)
        .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
        .where(
          and(
            eq(eventTable.guildId, guild.id),
            eq(eventTable.id, eventId),
            isNull(eventHeroNpcTable.retiredAt),
            inArray(eventHeroNpcTable.id, targets),
          ),
        )
        .orderBy(eventHeroNpcTable.id)
        .for("update", { of: eventHeroNpcTable }),
    );

    const row = heroRows.find(({ hero }) => hero.id === heroId);

    if (
      !row ||
      heroRows.length !== targets.length ||
      heroRows.some((item) => !visible(item.hero))
    )
      return yield* new ResourceNotFoundError("Hero not found");
    const minSpawnTime = new Date(data.minSpawnTime);
    const maxSpawnTime = new Date(data.maxSpawnTime);

    if (maxSpawnTime <= minSpawnTime)
      return yield* new InvalidRequestError("Invalid window bounds");
    const openedAt = new Date(yield* Clock.currentTimeMillis);

    const maps = yield* query(
      "events.respawn.open",
      Effect.gen(function* () {
        const [conflict] = yield* database
          .select({ id: windows.id })
          .from(windows)
          .where(
            and(
              inArray(windows.heroNpcId, targets),
              isNull(windows.closedAt),
              or(
                isNull(windows.outcome),
                gt(windows.maxSpawnTime, minSpawnTime),
              ),
            ),
          )
          .unionAll(
            database
              .select({ id: settlements.id })
              .from(settlements)
              .where(
                and(
                  inArray(settlements.heroNpcId, targets),
                  gt(settlements.killedAt, minSpawnTime),
                  gt(settlements.maxSpawnTimeAtKill, minSpawnTime),
                ),
              ),
          )
          .limit(1);

        if (conflict) return null;
        yield* database.insert(windows).values(
          targets.map((heroNpcId) => ({
            id: Bun.randomUUIDv7(),
            heroNpcId,
            openedAt,
            minSpawnTime,
            maxSpawnTime,
            actorMemberId,
            isFirst: data.isFirst ?? false,
          })),
        );

        const maps = yield* database
          .select()
          .from(eventMapTable)
          .where(
            and(
              isNull(eventMapTable.retiredAt),
              inArray(eventMapTable.heroNpcId, targets),
            ),
          )
          .orderBy(eventMapTable.id)
          .for("update");

        if (!maps.length) return [];

        const assigned = yield* database
          .selectDistinct({ id: eventMapToMemberTable.A })
          .from(eventMapToMemberTable)
          .innerJoin(
            eventMapTable,
            eq(eventMapTable.id, eventMapToMemberTable.A),
          )
          .innerJoin(memberTable, eq(memberTable.id, eventMapToMemberTable.B))
          .where(
            and(
              inArray(eventMapTable.heroNpcId, targets),
              eq(memberTable.active, true),
            ),
          );

        const ids = new Set(assigned.map((m) => m.id));

        const existing = yield* database
          .select({ id: gaps.mapId })
          .from(gaps)
          .where(and(inArray(gaps.heroNpcId, targets), isNull(gaps.endedAt)));

        const openIds = new Set(existing.map((m) => m.id));
        const missing = maps.filter((m) => !openIds.has(m.id));

        if (missing.length)
          yield* database.insert(gaps).values(
            missing.map((m) => ({
              id: Bun.randomUUIDv7(),
              heroNpcId: m.heroNpcId,
              mapId: m.id,
              startedAt: openedAt,
              gapType: ids.has(m.id)
                ? ("UNCOVERED" as const)
                : ("UNASSIGNED" as const),
            })),
          );

        return maps;
      }),
    );

    if (!maps)
      return yield* new InvalidRequestError(
        "An active, pending or settled window overlaps this period",
      );

    if (data.updateSharedTimer)
      yield* timers.openEventRespawnTimer({
        afterCommit,
        guildId: guild.id,
        world: row.event.world,
        npcId: getEventHeroNpcId(row.hero),
        npcName: row.hero.npcName,
        npcIcon: row.hero.npcIcon,
        npcLvl: row.hero.npcLvl,
        npcType: row.hero.npcType,
        minSpawnTime,
        maxSpawnTime,
        createdById: actorMemberId,
        isUsingSyntheticId: row.hero.npcId === null,
      });
    afterCommit(
      Effect.suspend(() =>
        Effect.all(
          [
            Effect.forEach(
              heroRows,
              ({ hero }) =>
                publish(RabbitRoutingKey.EVENT_RESPAWN_WINDOW_OPENED, {
                  guildId: guild.id,
                  eventId,
                  heroId: hero.id,
                  heroNpcLvl: hero.npcLvl,
                }),
              { concurrency: 4, discard: true },
            ),
            Effect.forEach(
              maps,
              (map) =>
                publish(RabbitRoutingKey.PRESENCE_CHECK_REQUEST, {
                  guildId: guild.id,
                  world: row.event.world,
                  mapId: map.mapId,
                  mapName: map.mapName,
                }),
              { concurrency: 4, discard: true },
            ),
          ],
          { concurrency: "unbounded", discard: true },
        ),
      ),
    );

    return { success: true, minSpawnTime, maxSpawnTime };
  });

  return {
    open: Effect.fn("openRespawnWindow")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      data: OpenRespawnWindowRequest,
      actorMemberId: number,
      visible: (hero: typeof eventHeroNpcTable.$inferSelect) => boolean,
    ) {
      return yield* atomic(guild.id, eventId, (afterCommit) =>
        persistOpen(
          afterCommit,
          guild,
          eventId,
          heroId,
          data,
          actorMemberId,
          visible,
        ),
      );
    }),
    reset: Effect.fn("resetRespawnWindow")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      data: { reason: string; windowId?: string },
      actorMemberId: number,
    ) {
      const { windowId } = data;

      if (!data.reason.trim() || !windowId)
        return yield* new InvalidRequestError("Window and reason required");

      return yield* atomic(guild.id, eventId, (afterCommit) =>
        Effect.gen(function* () {
          const [row] = yield* query(
            "events.reset.hero",
            queryEventHero(database, guild.id, eventId, heroId).for("update", {
              of: eventHeroNpcTable,
            }),
          );

          if (!row) return yield* new ResourceNotFoundError("Hero not found");

          const [window] = yield* query(
            "events.reset.window",
            database
              .select({ outcome: windows.outcome })
              .from(windows)
              .where(
                and(
                  eq(windows.id, windowId),
                  eq(windows.heroNpcId, heroId),
                  isNull(windows.closedAt),
                ),
              )
              .for("update"),
          );

          if (!window)
            return yield* new InvalidRequestError("Window no longer open");
          const closedAt = new Date(yield* Clock.currentTimeMillis);
          yield* query(
            "events.reset.cancel",
            database
              .update(windows)
              .set({
                closedAt,
                resolvedBy: actorMemberId,
                outcome: "CANCELLED",
                reason: data.reason.trim(),
              })
              .where(eq(windows.id, windowId)),
          );

          if (window.outcome !== "REVIEW")
            yield* makeEventGapWrites(database).closeAllGapsForHero(
              heroId,
              closedAt,
            );

          afterCommit(
            publish(RabbitRoutingKey.EVENT_RESPAWN_WINDOW_CLOSED, {
              guildId: guild.id,
              eventId,
              heroId,
              heroNpcLvl: row.hero.npcLvl,
            }),
          );
        }),
      );
    }),

    close: Effect.fn("closeRespawnWindow")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      data: CloseRespawnWindowRequest,
      actorMemberId: number,
    ) {
      return yield* atomic(guild.id, eventId, (afterCommit) =>
        Effect.gen(function* () {
          const heroRows = yield* query(
            "events.respawn.close.hero",
            queryEventHero(database, guild.id, eventId, heroId).for("update", {
              of: eventHeroNpcTable,
            }),
          );

          const row = heroRows[0];

          if (!row) {
            return yield* new ResourceNotFoundError("Hero not found");
          }

          const timerLookup = {
            guildId: guild.id,
            world: row.event.world,
            npcId: getEventHeroNpcId(row.hero),
            npcName: row.hero.npcName,
          };

          if (!data.windowId)
            return yield* new InvalidRequestError("Window required");

          const error = validateSettlement(data, row.hero.settlementPolicy);

          if (error) return yield* error;

          const [window] = yield* query(
            "events.close.window",
            database
              .select()
              .from(windows)
              .where(
                and(
                  eq(windows.id, data.windowId),
                  eq(windows.heroNpcId, heroId),
                  isNull(windows.closedAt),
                ),
              )
              .for("update"),
          );

          if (!window)
            return yield* new InvalidRequestError("Window no longer open");

          const killedAt = yield* settlementTime(
            data,
            window,
            row.event.startsAt,
          );

          yield* manualKill.record({
            guildId: guild.id,
            hero: row.hero,
            event: row.event,
            timer: {
              ...window,
              createdById: window.actorMemberId,
              windowOpenedAt: window.openedAt,
            },
            settlement: {
              afterCommit,
              windowId: window.id,
              outcome: data.effortOnly ? "EFFORT" : "KILL",
              resolvedBy: actorMemberId,
              reason: data.reason?.trim(),
              killedAt,
            },
          });

          if (data.updateSharedTimer) {
            const removed = yield* timers.closeEventRespawnTimer({
              ...timerLookup,
              expected: window,
              afterCommit,
            });

            if (!removed)
              return yield* new InvalidRequestError(
                "Shared timer no longer matches this window",
              );
          }

          afterCommit(
            Effect.suspend(() =>
              publish(RabbitRoutingKey.EVENT_RESPAWN_WINDOW_CLOSED, {
                guildId: guild.id,
                eventId,
                heroId,
                heroNpcLvl: row.hero.npcLvl,
              }),
            ),
          );

          if (data.createNewWindow) {
            if (!data.newMinSpawnTime || !data.newMaxSpawnTime) {
              return yield* new InvalidRequestError(
                "Missing spawn window bounds for new window",
              );
            }

            yield* persistOpen(
              afterCommit,
              guild,
              eventId,
              heroId,
              {
                minSpawnTime: data.newMinSpawnTime,
                maxSpawnTime: data.newMaxSpawnTime,
              },
              actorMemberId,
              (hero) => hero.id === heroId,
            );
          }

          return { success: true };
        }),
      );
    }),
  };
};

export type EventRespawnCommands = ReturnType<typeof makeEventRespawnCommands>;
