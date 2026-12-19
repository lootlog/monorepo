import { Effect } from "effect";
import type { RedisService } from "#src/redis/redis.service";
import type { RedisError } from "effect/persistence/Redis";
import { eventReadCacheScope } from "#src/events/catalog/event-read-cache.service";

export const invalidateEventCache = (
  redis: Pick<RedisService, "invalidateScopes" | "deleteByPattern">,
  guildId: string,
  eventId: string,
  message: string,
  wrappedPattern?: string,
) => {
  const invalidate = <A>(operation: Effect.Effect<A, RedisError>) =>
    operation.pipe(
      Effect.catch((error) => Effect.logWarning(message, { error })),
    );

  return Effect.all(
    [
      ...[
        eventReadCacheScope(guildId, "guild"),
        eventReadCacheScope(guildId, eventId),
      ].map((scope) => invalidate(redis.invalidateScopes(scope))),
      ...(wrappedPattern
        ? [invalidate(redis.deleteByPattern(wrappedPattern))]
        : []),
    ],
    { concurrency: "unbounded", discard: true },
  );
};

export const makeEventReadInvalidator =
  (redis: Pick<RedisService, "invalidateScopes" | "deleteByPattern">) =>
  (guildId: string, eventId: string) =>
    invalidateEventCache(
      redis,
      guildId,
      eventId,
      "Failed to invalidate event read cache",
    );
