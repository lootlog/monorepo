import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import { recordNpcSpawnPositions } from "#src/npc-spawns/npc-spawn-positions";
import { getOrSetStaleJson } from "#src/redis/stale-json-cache";
import { getLootListCacheScope } from "#src/shared/cache";
import { makeUserFeed } from "#src/users/user-feed";
import { makeUserLootStats } from "#src/loots/query/user-loot-stats";
import { makeUserWrappedCompute } from "#src/wrapped/user-wrapped";
import { makeUserWrappedOperations } from "#src/wrapped/user-wrapped-operations";
import { makeWrappedSections } from "#src/wrapped/wrapped-sections";
import { makeGuildWrapped } from "#src/wrapped/guild-wrapped";
import { makeWrappedLegendTotals } from "#src/wrapped/wrapped-legend-totals";
import { makeWrappedTitles } from "#src/wrapped/wrapped-titles";
import { PlatformFeaturesData } from "#src/platform-features/platform-features";
import { platformFeaturesData } from "#src/runtime/features/platform-features";
import { ApiRuntimeConfig } from "#src/runtime/infrastructure/api-runtime-config";
import { makeGuildKillActivityPublisher } from "#src/kills/guild-kill-activity";
import { ApiDatabase } from "#src/database/drizzle/database";
import { makeGuildKillQueries } from "#src/kills/guild-kill-queries";
import { makeKillCreation } from "#src/kills/kill-creation";
import type { KillQueryCache } from "#src/kills/kill-query-support";
import { makeKillStatsPersistence } from "#src/kills/kill-stats.repository";
import { makeMemberKillQuery } from "#src/kills/member-kill-query";
import { makeUserKillQueries } from "#src/kills/user-kill-queries";
import { makeRedisLockManager } from "#src/redis/redlock";
import { makeLootAllocationPersistence } from "#src/loots/allocation/loot-allocation.repository";
import { makeLootAllocationOperations } from "#src/loots/allocation/loot-allocation.operations";
import { makeLootPersistence } from "#src/loots/loot.repository";
import { makeLootSubmissionAcceptancePersistence } from "#src/loots/submission/loot-submission-acceptance.repository";
import {
  makeLootPublicationDispatcher,
  makeLootSnapshotReader,
} from "#src/loots/submission/loot-publication-outbox";
import { makeOutboxWorker } from "@lootlog/database/outbox";
import { makeLootDrawAnnouncementDispatcher } from "#src/loots/loot-draw-announcement-outbox";
import { makeLootSubmissionAcceptance } from "#src/loots/submission/loot-submission-acceptance.service";
import {
  makeLootsOperations,
  type LootsOperations,
} from "#src/loots/loots.operations";
import { makeLootQueryOperations } from "#src/loots/query/loot-query.operations";
import { makeLootQueryPersistence } from "#src/loots/query/loot-query.repository";
import { LootStatsService } from "#src/loots/query/loot-stats.service";
import { DependencyUnavailableError } from "@lootlog/protocol/http/errors";
import { RabbitMessaging, eventMessage } from "@lootlog/messaging";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import { Context, Effect, Layer } from "effect";
import { BingoOutboxes } from "#src/bingo/bingo-data";
import { enqueueBingoKill } from "#src/bingo/bingo-evaluator";
import { recordsDataLayer } from "#src/http-api/access/records.data-layer";
import { ApiRedis } from "#src/runtime/infrastructure/api-redis";

interface RecordsServicesValue {
  readonly layer: ReturnType<typeof recordsDataLayer>;
  readonly loots: LootsOperations;
  readonly runLootPublications: Effect.Effect<never>;
  readonly runLootDrawAnnouncements: Effect.Effect<never>;
}

export class RecordsServices extends Context.Service<
  RecordsServices,
  RecordsServicesValue
>()("@lootlog/api/http-api/RecordsServices") {}

export const recordsServicesLive = Layer.effect(
  RecordsServices,
  Effect.gen(function* () {
    const redis = yield* ApiRedis;
    const rabbit = yield* RabbitMessaging;
    const database = yield* ApiDatabase;
    const config = yield* ApiRuntimeConfig;
    const wrappedSections = yield* makeWrappedSections(config.rpc);
    const features = yield* PlatformFeaturesData;
    const bingoOutboxes = yield* BingoOutboxes;
    const lootStats = new LootStatsService(database, redis);
    const locks = makeRedisLockManager(redis);

    const lootQuery = makeLootQueryOperations(
      makeLootQueryPersistence(database),
    );

    const dispatchLootPublications = makeLootPublicationDispatcher(
      database,
      rabbit,
      (organizationIds) =>
        Effect.forEach(
          organizationIds,
          (guildId) => redis.invalidateScopes(getLootListCacheScope(guildId)),
          { concurrency: "unbounded", discard: true },
        ),
      makeLootSnapshotReader(lootQuery),
    );

    const lootPublications = yield* makeOutboxWorker(
      "Loot publication",
      dispatchLootPublications(),
    );

    const acceptance = makeLootSubmissionAcceptance(
      makeLootSubmissionAcceptancePersistence(database),
      {
        withLock: (resource, ttlMilliseconds, options, effect) =>
          Effect.suspend(() => {
            const unavailable = new DependencyUnavailableError(
              "Failed to acquire loot lock",
            );

            return locks
              .withLock(
                resource,
                ttlMilliseconds,
                effect,
                () => unavailable,
                options,
              )
              .pipe(
                Effect.tapError((error) =>
                  error === unavailable
                    ? Effect.logError({
                        message: "Lock acquisition failed for createLoot",
                        resource,
                      })
                    : Effect.void,
                ),
              );
          }),
      },
      lootPublications.signal,
    );

    const lootPersistence = makeLootPersistence(database);

    const lootDrawAnnouncements = yield* makeOutboxWorker(
      "Loot draw announcement",
      makeLootDrawAnnouncementDispatcher(
        database,
        {
          loot: lootQuery.fetchOrganizationLoot,
          draws: lootPersistence.listDraws,
        },
        (event, messageId) =>
          rabbit.publish(
            eventMessage(
              RabbitRoutingKey.NOTIFICATIONS_LOOT_DRAW_RESOLVED,
              event,
              { messageId },
            ),
          ),
      )(),
    );

    const loots = makeLootsOperations({
      persistence: lootPersistence,
      query: lootQuery,
      redis,
      signalDrawAnnouncements: lootDrawAnnouncements.signal,
    });

    const killStatsPersistence = makeKillStatsPersistence(database);

    const killQueryCache: KillQueryCache = {
      getOrSet: (key, schema, factory, ttlSeconds, scopes) =>
        redis.getOrSetJson({
          key,
          scopes,
          codec: makeJsonCodec(schema),
          factory,
          ttlSeconds,
          onError: (error) =>
            Effect.logWarning("Kill statistics cache unavailable", error),
        }),
    };

    const legendTotals = makeWrappedLegendTotals(database, redis);

    return {
      runLootPublications: lootPublications.run,
      runLootDrawAnnouncements: lootDrawAnnouncements.run,
      loots,
      layer: recordsDataLayer({
        userFeed: makeUserFeed(database),
        userLootStats: makeUserLootStats(database),
        requireWrapped: (userId) => features.require("wrapped", userId),
        guildWrapped: makeGuildWrapped(database, redis, legendTotals),
        wrappedTitles: makeWrappedTitles(database, redis),
        wrappedTitlesShownTo: (userId) =>
          Effect.map(features.availableTo(userId), (available) =>
            available.includes("wrappedTitles"),
          ),
        userWrapped: makeUserWrappedOperations(
          database,
          makeUserWrappedCompute(database, wrappedSections, legendTotals),
        ),
        createKill: makeKillCreation(
          database,
          {
            invalidateScopes: redis.invalidateScopes,
            deleteIfValue: redis.deleteIfValue,
            setNx: redis.setNX,
            setNxGet: redis.setNxGet,
          },
          makeGuildKillActivityPublisher(database, rabbit),
          (recipientUserId) =>
            rabbit
              .publish(
                eventMessage(RabbitRoutingKey.USERS_KILL_STATS_CHANGED, {
                  recipientUserId,
                }),
              )
              .pipe(
                Effect.asVoid,
                Effect.catch(() =>
                  Effect.logWarning(
                    "Personal kill statistics refresh hint failed",
                  ),
                ),
              ),
          { enqueue: enqueueBingoKill, committed: bingoOutboxes.signalKills },
        ),
        guildKillQueries: makeGuildKillQueries(killStatsPersistence, {
          getOrSetStale: (key, schema, load, freshSeconds) =>
            getOrSetStaleJson(redis, {
              key,
              schema,
              freshSeconds,
              retainSeconds: 24 * 3_600,
              factory: load,
              onError: (error) =>
                Effect.logWarning("Kill statistics cache unavailable", error),
            }),
        }),
        memberKillQuery: makeMemberKillQuery(
          killStatsPersistence,
          killQueryCache,
        ),
        userKillQueries: makeUserKillQueries(database, killQueryCache),
        loots,
        lootStats,
        lootSubmissionAcceptance: acceptance,
        recordNpcSpawnPositions: (gameVersion, npcs) =>
          recordNpcSpawnPositions(database, gameVersion, npcs),
        lootAllocation: makeLootAllocationOperations({
          persistence: makeLootAllocationPersistence(database),
          cache: redis,
          publisher: {
            publish: (event) =>
              rabbit.publish(
                eventMessage(RabbitRoutingKey.GUILDS_LOOTS_SHARE_UPDATE, event),
              ),
          },
        }),
      }),
    };
  }),
).pipe(Layer.provide(platformFeaturesData));

export const recordsData = Layer.unwrap(
  Effect.map(RecordsServices, ({ layer }) => layer),
);
