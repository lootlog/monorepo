import { RpcUnavailableError } from "@lootlog/rpc/errors";
import { ActivityRpcGroup } from "@lootlog/rpc/activity";
import { makeRpcClient } from "@lootlog/rpc/client";
import { makeEventVerification } from "#src/events/kills/event-evidence-verification";
import { makeOutboxWorker } from "@lootlog/database/outbox";
import { makeEventSettlementDispatcher } from "#src/events/kills/event-settlement-outbox";
import { makeEventKillHistory } from "#src/events/history/event-kill-history";
import { ApiDatabase } from "#src/database/drizzle/database";
import { makeEventTimerStore } from "#src/events/respawn/event-timer.repository";
import {
  makeEventTimersPort,
  type EventTimersPort,
} from "#src/events/respawn/event-timers.port";
import { makeRedisLockManager } from "#src/redis/redlock";
import { RabbitMessaging, makeEventPublisher } from "@lootlog/messaging";
import { Context, Effect, Layer, Option, Schedule } from "effect";
import { ApiRedis } from "#src/runtime/infrastructure/api-redis";
import { ApiRuntimeConfig } from "#src/runtime/infrastructure/api-runtime-config";
import { makeDiscordBotRpcClient } from "#src/discord-bot-client/discord-bot-client";
import { makeEventAccess } from "#src/events/event-access";
import { makeEventCatalogMutations } from "#src/events/catalog/event-catalog-mutations";
import { makeEventCreation } from "#src/events/catalog/event-creation";
import { makeEventDeletion } from "#src/events/catalog/event-deletion";
import { makeEventMapVisits } from "#src/events/monitoring/event-map-visits";
import { makeEventGapReads } from "#src/events/monitoring/event-gap-reads";
import { makeEventHeroSummary } from "#src/events/kills/event-hero-summary";
import { makeEventMapAssignments } from "#src/events/coordination/event-map-assignments";
import { makeEventParticipation } from "#src/events/coordination/event-participation";
import { makeEventPointEdits } from "#src/events/kills/event-point-edits";
import { makeEventPointRecalculation } from "#src/events/kills/event-point-recalculation";
import { makeEventPresenceStats } from "#src/events/monitoring/event-presence-stats";
import {
  makeEventPresenceTracking,
  type EventPresenceTracking,
} from "#src/events/monitoring/event-presence-tracking";
import { makeEventRankingRead } from "#src/events/ranking/event-ranking-read";
import { makeEventRespawnCommands } from "#src/events/respawn/event-respawn-commands";
import { makeEventUpdate } from "#src/events/catalog/event-update";
import { makeEventsAssignment } from "#src/events/coordination/events-assignment.operations";
import { makeEventsCatalogRead } from "#src/events/catalog/events-catalog-read";
import { makeEventsCatalog } from "#src/events/catalog/events-catalog.operations";
import { makeEventsMonitoring } from "#src/events/monitoring/events-monitoring.operations";
import { makeEventsPins } from "#src/events/pins/events-pins.operations";
import { makeEventsRanking } from "#src/events/ranking/events-ranking.operations";
import { makeActiveEventHeroStore } from "#src/events/kills/active-event-hero.repository";
import { makeEventEmitter } from "#src/events/event-emitter";
import { makeEventKillStore } from "#src/events/kills/event-kill.repository";
import {
  makeEventKills,
  type EventKills,
} from "#src/events/kills/event-kill.service";
import { makeEventPointsStore } from "#src/events/kills/event-points.repository";
import { makeEventPoints } from "#src/events/kills/event-points.service";
import { makeEventReadCache } from "#src/events/catalog/event-read-cache.service";
import { makeEventRespawnStore } from "#src/events/respawn/event-respawn.repository";
import { makeEventRespawn } from "#src/events/respawn/event-respawn.service";
import { makeEventSummaryStore } from "#src/events/monitoring/event-summary.repository";
import { makeEventSummary } from "#src/events/monitoring/event-summary.service";
import { makeEventActivityStore } from "#src/events/analytics/event-activity.repository";
import { makeActivityReport } from "#src/events/analytics/event-activity.service";
import { makeEventAnalyticsStore } from "#src/events/analytics/event-analytics.repository";
import { makeEventAnalytics } from "#src/events/analytics/event-analytics.service";
import { makePinnedEventsPersistence } from "#src/events/pins/pinned-events.repository";
import { eventDataLayer } from "#src/events/events.data-layer";
import { RecordsServices } from "#src/runtime/features/records";

export class EventTimers extends Context.Service<
  EventTimers,
  EventTimersPort
>()("@lootlog/api/http-api/EventTimers") {}

export const eventTimersLive = Layer.effect(
  EventTimers,
  Effect.gen(function* () {
    const redis = yield* ApiRedis;
    const rabbit = yield* RabbitMessaging;
    const database = yield* ApiDatabase;

    return makeEventTimersPort({
      store: makeEventTimerStore(database),
      amqp: makeEventPublisher(rabbit),
      redis,
      locks: makeRedisLockManager(redis),
    });
  }),
);

interface EventsServicesValue {
  readonly layer: ReturnType<typeof eventDataLayer>;
  readonly kills: EventKills;
  readonly tracking: EventPresenceTracking;
}

export class EventsServices extends Context.Service<
  EventsServices,
  EventsServicesValue
>()("@lootlog/api/http-api/EventsServices") {}

export const eventsServicesLive = Layer.effect(
  EventsServices,
  Effect.gen(function* () {
    const redis = yield* ApiRedis;
    const rabbit = yield* RabbitMessaging;
    const database = yield* ApiDatabase;
    const config = yield* ApiRuntimeConfig;
    const discordBot = yield* makeDiscordBotRpcClient(config.rpc.discordBot);
    const timers = yield* EventTimers;
    const { loots } = yield* RecordsServices;

    const amqp = makeEventPublisher(rabbit);
    const readCache = makeEventReadCache(redis);
    const emitter = makeEventEmitter(amqp);
    const summary = makeEventSummary(makeEventSummaryStore(database));

    const tracking = makeEventPresenceTracking(
      database,
      timers,
      makeRedisLockManager(redis),
      emitter,
      readCache,
    );

    const points = makeEventPoints(
      makeEventPointsStore(database),
      emitter,
      readCache,
    );

    const activity = Option.isSome(config.rpc.activity)
      ? yield* makeRpcClient(ActivityRpcGroup, {
          ...config.rpc.activity.value,
          spanPrefix: "api.activity-rpc",
        })
      : undefined;

    const verify = makeEventVerification(
      database,
      points,
      readCache,
      (request) =>
        activity
          ? activity.confirmEventPresence(request)
          : Effect.fail(
              new RpcUnavailableError({ message: "Activity unavailable" }),
            ),
    );

    yield* verify().pipe(
      Effect.catch(() => Effect.logWarning("Event verification scan deferred")),
      Effect.repeat(Schedule.spaced("15 seconds")),
      Effect.forkScoped,
    );

    const settlements = yield* makeOutboxWorker(
      "Event settlement",
      makeEventSettlementDispatcher(database, amqp)(),
    );

    yield* settlements.run.pipe(Effect.forkScoped);

    const kill = makeEventKills(
      makeEventKillStore(database),
      makeActiveEventHeroStore(database),
      redis,
      settlements.signal,
      readCache,
      points,
      tracking,
      summary,
    );

    const respawn = makeEventRespawn(
      makeEventRespawnStore(database),
      readCache,
      timers,
    );

    const analyticsStore = makeEventAnalyticsStore(database);
    const analytics = makeEventAnalytics(analyticsStore, readCache, loots);

    const presenceStats = makeEventPresenceStats(database, readCache);
    const rankingRead = makeEventRankingRead(database, readCache);

    const catalogRead = makeEventsCatalogRead(database, redis);

    const eventAccess = makeEventAccess(database);

    const layer = eventDataLayer({
      history: makeEventKillHistory({
        database,
        eventAccess,
        readCache,
        points,
      }),
      assignment: makeEventsAssignment(
        eventAccess,
        makeEventCatalogMutations(database, redis),
        makeEventMapAssignments(database, redis, timers, amqp),
      ),
      catalog: {
        ...makeEventsCatalog(analytics),
        ...makeActivityReport(
          analyticsStore,
          makeEventActivityStore(database),
          readCache,
        ),
        ...catalogRead,
        createEvent: makeEventCreation(database, redis, (event) => {
          if (!event.endsAt) return Effect.void;

          const now = Date.now();

          const startMs = Math.max(
            event.startsAt?.getTime() ?? now,
            now + 60_000,
          );

          if (event.endsAt.getTime() <= startMs) return Effect.void;

          return discordBot
            .createGuildScheduledEvent({
              guildId: event.guildId,
              name: event.name,
              description: `Event Lootlog · świat ${event.world}`,
              startsAt: new Date(startMs).toISOString(),
              endsAt: event.endsAt.toISOString(),
              location: new URL(
                `/${event.guildId}/events/${event.id}`,
                config.webAppUrl,
              ).toString(),
            })
            .pipe(Effect.ignoreCause);
        }),
        deleteEvent: makeEventDeletion(database, redis),
        recalculatePoints: makeEventPointRecalculation(database, redis, {
          recalculate: points.recalculateEventPoints,
        }),
        updateEvent: makeEventUpdate(database, redis, catalogRead),
      },
      monitoring: makeEventsMonitoring(
        presenceStats,
        respawn,
        eventAccess,
        makeEventGapReads(database, readCache),
        makeEventRespawnCommands(database, redis, timers, amqp, {
          record: ({ guildId, hero, event, timer, settlement }) =>
            kill
              .recordHeroKill(
                guildId,
                hero,
                event,
                {
                  minSpawnTime: timer.minSpawnTime,
                  maxSpawnTime: timer.maxSpawnTime,
                  memberId: timer.createdById,
                  previousMinSpawnTime: timer.minSpawnTime,
                  previousMaxSpawnTime: timer.maxSpawnTime,
                  windowOpenedAt: timer.windowOpenedAt,
                },
                true,
                settlement,
              )
              .pipe(Effect.asVoid),
        }),
        makeEventMapVisits(database, redis, eventAccess.isHeroVisible),
      ),
      pins: makeEventsPins(makePinnedEventsPersistence(database)),
      ranking: makeEventsRanking(
        rankingRead,
        catalogRead,
        eventAccess,
        makeEventParticipation(database, redis, amqp),
        makeEventPointEdits(database, redis, amqp),
        makeEventHeroSummary(database, readCache, timers),
      ),
    });

    return { kills: kill, layer, tracking };
  }),
);

export const eventsData = Layer.unwrap(
  Effect.map(EventsServices, ({ layer }) => layer),
);
