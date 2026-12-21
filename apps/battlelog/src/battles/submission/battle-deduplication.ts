import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import { DependencyUnavailableError } from "@lootlog/protocol/http/errors";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import type { RedisStore } from "#src/infrastructure/redis-store";
import { Clock, Effect, Schema } from "effect";
import type { CreateBattleResult } from "#src/battles/battle-service";

export interface BattleDeduplicationTiming {
  readonly cacheTtlSeconds: number;
  readonly lockRefreshIntervalMs: number;
  readonly lockTtlSeconds: number;
  readonly waitIntervalMs: number;
  readonly waitTimeoutMs: number;
}

export const defaultBattleDeduplicationTiming: BattleDeduplicationTiming = {
  cacheTtlSeconds: 10,
  lockRefreshIntervalMs: 10_000,
  lockTtlSeconds: 30,
  waitIntervalMs: 50,
  waitTimeoutMs: 30_000,
};

const CreateBattleResultCodec = makeJsonCodec(
  Schema.Struct({ battleId: Schema.String }),
);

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

export type BattleDeduplicationStore = Pick<
  RedisStore,
  "getJson" | "setJson" | "setNX" | "evalScript"
>;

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

  const runBattleCreationSingleFlight = Effect.fnUntraced(function* <E, E2>(
    semanticFingerprint: string,
    create: Effect.Effect<CreateBattleResult, E>,
    reconcile: (result: CreateBattleResult) => Effect.Effect<void, E2>,
  ) {
    const cacheKey = `battle-submission:${semanticFingerprint}`;
    const lockKey = `${cacheKey}:lock`;
    const deadline = (yield* Clock.currentTimeMillis) + timing.waitTimeoutMs;

    const readCached = requireRedis(
      redisService.getJson(cacheKey, CreateBattleResultCodec),
    ).pipe(Effect.tap((result) => (result ? reconcile(result) : Effect.void)));

    const createIfMissing = Effect.gen(function* () {
      const cached = yield* readCached;

      if (cached) return cached;

      const result = yield* create;

      yield* requireRedis(
        redisService.setJson(cacheKey, result, timing.cacheTtlSeconds),
      );

      return result;
    });

    while (true) {
      const cached = yield* readCached;

      if (cached) return cached;

      if ((yield* Clock.currentTimeMillis) >= deadline) {
        return yield* new DependencyUnavailableError(
          "Battle deduplication timed out; retry the request",
        );
      }

      const token = crypto.randomUUID();

      const result = yield* Effect.acquireUseRelease(
        requireRedis(redisService.setNX(lockKey, token, timing.lockTtlSeconds)),
        (acquired) =>
          acquired
            ? withRenewal(lockKey, token, createIfMissing)
            : Effect.succeed(null),
        (acquired) => (acquired ? releaseLock(lockKey, token) : Effect.void),
      );

      if (result) return result;

      yield* Effect.sleep(`${timing.waitIntervalMs} millis`);
    }
  });

  return { runBattleCreationSingleFlight };
};

export type BattleDeduplication = ReturnType<typeof makeBattleDeduplication>;
