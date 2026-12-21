import { DependencyUnavailableError } from "@lootlog/protocol/http/errors";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import type { RedisStore } from "#src/infrastructure/redis-store";
import { Clock, Effect } from "effect";
import type { CreateBattleResult } from "#src/battles/battle-service";

export interface BattleDeduplicationTiming {
  readonly lockRefreshIntervalMs: number;
  readonly lockTtlSeconds: number;
  readonly waitIntervalMs: number;
  readonly waitTimeoutMs: number;
}

export const defaultBattleDeduplicationTiming: BattleDeduplicationTiming = {
  lockRefreshIntervalMs: 10_000,
  lockTtlSeconds: 30,
  waitIntervalMs: 50,
  waitTimeoutMs: 30_000,
};

const EXTEND_BATTLE_DEDUPLICATION_LOCK_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("expire", KEYS[1], ARGV[2])
end
return 0
`;

const RELEASE_BATTLE_DEDUPLICATION_LOCK_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0
`;

export type BattleDeduplicationStore = Pick<RedisStore, "setNX" | "evalScript">;

export const makeBattleDeduplication = (
  redisService: BattleDeduplicationStore,
  timing: BattleDeduplicationTiming,
) => {
  const requireRedis = <Result, E>(operation: Effect.Effect<Result, E>) => {
    return operation.pipe(
      withAdapterSpan("Battles_deduplicationRedis", "battlelog-infrastructure"),
      Effect.tapError((error) =>
        Effect.logWarning("Battle deduplication Redis call failed", error),
      ),
      Effect.mapError(
        () =>
          new DependencyUnavailableError(
            "Battle deduplication is temporarily unavailable",
          ),
      ),
    );
  };

  const releaseLock = (lockKey: string, lockToken: string) => {
    return redisService
      .evalScript<number>(
        RELEASE_BATTLE_DEDUPLICATION_LOCK_SCRIPT,
        [lockKey],
        [lockToken],
      )
      .pipe(
        withAdapterSpan(
          "Battles_releaseDeduplicationLock",
          "battlelog-infrastructure",
        ),
        Effect.ignore,
      );
  };

  const withRenewal = <Result, E>(
    lockKey: string,
    lockToken: string,
    operation: Effect.Effect<Result, E>,
  ) => {
    const renewal = Effect.forever(
      Effect.sleep(`${timing.lockRefreshIntervalMs} millis`).pipe(
        Effect.andThen(
          requireRedis(
            redisService.evalScript<number>(
              EXTEND_BATTLE_DEDUPLICATION_LOCK_SCRIPT,
              [lockKey],
              [lockToken, timing.lockTtlSeconds],
            ),
          ),
        ),
        Effect.flatMap((extended) => {
          if (extended !== 1) {
            return Effect.fail(
              new DependencyUnavailableError(
                "Battle deduplication lock was lost; retry the request",
              ),
            );
          }

          return Effect.void;
        }),
      ),
    );

    return Effect.raceFirst(Effect.uninterruptible(operation), renewal);
  };

  const runBattleCreationSingleFlight = Effect.fnUntraced(function* <E>(
    semanticFingerprint: string,
    create: Effect.Effect<CreateBattleResult, E>,
  ) {
    const lockKey = `battle-submission:${semanticFingerprint}:lock`;
    const deadline = (yield* Clock.currentTimeMillis) + timing.waitTimeoutMs;

    while (true) {
      if ((yield* Clock.currentTimeMillis) >= deadline) {
        return yield* new DependencyUnavailableError(
          "Battle deduplication timed out; retry the request",
        );
      }

      const token = crypto.randomUUID();

      const result = yield* Effect.acquireUseRelease(
        requireRedis(redisService.setNX(lockKey, token, timing.lockTtlSeconds)),
        (acquired) =>
          acquired ? withRenewal(lockKey, token, create) : Effect.succeed(null),
        (acquired) => (acquired ? releaseLock(lockKey, token) : Effect.void),
      );

      if (result) return result;

      yield* Effect.sleep(`${timing.waitIntervalMs} millis`);
    }
  });

  return { runBattleCreationSingleFlight };
};

export type BattleDeduplication = ReturnType<typeof makeBattleDeduplication>;
