import { makeWorldMap } from "#src/maps/world-map";
import { makeMapsOperation } from "#src/maps/maps.operations";
import { PublicGuildStatsCardRepository } from "#src/public-guild-stats-card/public-guild-stats-card.repository";
import {
  PublicGuildStatsCardAdapterError,
  PublicGuildStatsCardImageAdapter,
  makePublicGuildStatsCard,
} from "#src/public-guild-stats-card/public-guild-stats-card.service";
import { Effect, Layer, Exit } from "effect";
import { ApiDatabase } from "#src/database/drizzle/database";
import { makeSharedWrappedReader } from "#src/wrapped/user-wrapped-operations";
import { makeWrappedCard } from "#src/wrapped/wrapped-card";
import { PlatformFeaturesData } from "#src/platform-features/platform-features";
import { platformFeaturesData } from "#src/runtime/features/platform-features";
import { HttpClient } from "effect/http";
import {
  PublicSystemData,
  PublicSystemOperationError,
} from "#src/http-api/access/public-system.access";
import { ApiRedis } from "#src/runtime/infrastructure/api-redis";
import { ApiRuntimeConfig } from "#src/runtime/infrastructure/api-runtime-config";

export const publicSystemData = Layer.unwrap(
  Effect.gen(function* () {
    const redis = yield* ApiRedis;
    const config = yield* ApiRuntimeConfig;
    const httpClient = yield* HttpClient.HttpClient;
    const repository = yield* PublicGuildStatsCardRepository;
    const database = yield* ApiDatabase;

    const cacheOperation = <A>(effect: Effect.Effect<A, unknown>) =>
      Effect.mapError(
        effect,
        (cause) => new PublicGuildStatsCardAdapterError({ cause }),
      );

    const features = yield* PlatformFeaturesData;
    const requireWrapped = features.require("wrapped", null);
    const readSharedWrapped = makeSharedWrappedReader(database);

    const wrappedCard = makeWrappedCard({
      read: readSharedWrapped,
      cache: config.isLocal
        ? { get: () => Effect.succeed(null), set: () => Effect.void }
        : {
            get: (key) => redis.get(key),
            set: (key, value, ttl) => redis.set(key, value, ttl),
          },
    });

    const getMaps = makeMapsOperation({
      httpClient,
      redis,
      url: config.mapsApiUrl,
    }).pipe(
      Effect.mapError((cause) => new PublicSystemOperationError({ cause })),
    );

    const worldMap = makeWorldMap(database, getMaps, redis);

    const atlas = yield* Effect.cachedWithTTL(worldMap.atlas, (exit) =>
      Exit.isSuccess(exit) ? "60 seconds" : 0,
    );

    return PublicSystemData.layerServices({
      getMaps,
      worldMap: { ...worldMap, atlas },
      statsCard: makePublicGuildStatsCard({
        repository,
        environment: config.environment,
        image: new PublicGuildStatsCardImageAdapter(httpClient),
        cache: {
          get: (key) => cacheOperation(redis.get(key)),
          set: (key, value, ttl) => cacheOperation(redis.set(key, value, ttl)),
          setNX: (key, value, ttl) =>
            cacheOperation(redis.setNX(key, value, ttl)),
          del: (key) => cacheOperation(redis.del(key)).pipe(Effect.asVoid),
        },
      }),
      sharedWrapped: (token) =>
        Effect.andThen(requireWrapped, readSharedWrapped(token)),
      wrappedCard: (token) =>
        Effect.andThen(requireWrapped, wrappedCard(token)),
      local: config.isLocal,
    });
  }),
).pipe(
  Layer.provide(PublicGuildStatsCardRepository.layerDatabase),
  Layer.provide(platformFeaturesData),
);
