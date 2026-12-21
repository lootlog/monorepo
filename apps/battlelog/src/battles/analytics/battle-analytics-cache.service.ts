import { ContextLogger } from "@lootlog/instrumentation";
import type { RedisStore } from "#src/infrastructure/redis-store";
import { Effect } from "effect";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";

const ANALYTICS_CACHE_TTL_SECONDS = 5 * 60;

const GENERATION_TTL_SECONDS = 60 * 60;

const CACHE_GENERATION_SCRIPT = `
local generation = redis.call("GET", KEYS[1])
if not generation then
  generation = ARGV[1]
  redis.call("SET", KEYS[1], generation, "EX", ARGV[2])
elseif redis.call("TTL", KEYS[1]) == -1 then
  redis.call("EXPIRE", KEYS[1], ARGV[2])
end
return generation
`;

export const makeBattleAnalyticsCache = (
  redisService: Pick<RedisStore, "evalScript" | "getOrSetJson" | "del">,
) => {
  const logger = new ContextLogger("BattleAnalyticsCache");

  const getOrSetJson = Effect.fnUntraced(function* <T>(
    userId: string,
    cacheKey: string,
    factory: () => Effect.Effect<T, unknown>,
    decodeJson: (value: string) => T,
    lockTtlSeconds?: number,
  ) {
    const generation = yield* redisService
      .evalScript<string>(
        CACHE_GENERATION_SCRIPT,
        [`battle-cache-generation:${userId}`],
        [crypto.randomUUID(), GENERATION_TTL_SECONDS],
      )
      .pipe(
        Effect.catch((error) => {
          logger.warn("Battle analytics cache unavailable", error);

          return Effect.undefined;
        }),
      );

    if (generation === undefined) return yield* factory();
    const versionedKey = `battle-cache:v5:${encodeURIComponent(userId)}:${generation}:${cacheKey}`;

    return yield* redisService.getOrSetJson<T, unknown, never>({
      key: versionedKey,
      ttlSeconds: ANALYTICS_CACHE_TTL_SECONDS,
      ...(lockTtlSeconds && {
        lockTtlSeconds,
        waitTimeoutMs: lockTtlSeconds * 1000,
      }),
      codec: { stringify: JSON.stringify, parse: decodeJson },
      factory: Effect.suspend(factory),
      onError: (error) =>
        Effect.sync(() =>
          logger.warn("Battle analytics cache unavailable", error),
        ),
    });
  });

  const invalidateUserAnalytics = (userId: string) =>
    redisService.del(`battle-cache-generation:${userId}`).pipe(
      Effect.asVoid,
      Effect.catch((error) => {
        logger.warn(
          `Failed to invalidate analytics cache for user ${userId}:`,
          error,
        );

        return Effect.void;
      }),
      withAdapterSpan("BattleAnalyticsCache_invalidateUser", "redis"),
    );

  return { getOrSetJson, invalidateUserAnalytics };
};

export type BattleAnalyticsCache = ReturnType<typeof makeBattleAnalyticsCache>;
