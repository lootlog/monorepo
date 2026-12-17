import { expect, test } from "bun:test";
import { Deferred, Effect, Fiber, Schema } from "effect";
import { TestClock } from "effect/testing";
import {
  getOrFillJson,
  makeJsonCodec,
  type CacheFillStore,
} from "../src/redis-cache-fill.js";

const memoryStore = (): CacheFillStore<Error> => {
  const values = new Map<string, string>();

  return {
    getJson: (key, codec) =>
      Effect.sync(() => {
        const value = values.get(key);

        return value === undefined ? null : codec.parse(value);
      }),
    setNX: (key, value) =>
      Effect.sync(() => {
        if (values.has(key)) return false;
        values.set(key, value);

        return true;
      }),
    eval: <A>(_script: string, keys: string[], args: Array<string | number>) =>
      Effect.sync(() => {
        const [lockKey, key] = keys;
        const [token, value] = args;
        const owned = lockKey !== undefined && values.get(lockKey) === token;

        if (owned && key !== undefined) values.set(key, String(value));

        if (owned && key === undefined) values.delete(lockKey);

        // SAFETY: getOrFillJson only counts the reply of its publish and release scripts.
        return (owned ? 1 : 0) as A;
      }),
  };
};

test("a waiter keeps waiting for an owner whose fill outlasts two seconds instead of filling again", async () => {
  const store = memoryStore();
  const codec = makeJsonCodec(Schema.Finite);
  let waiterFills = 0;

  const fill = <E>(factory: Effect.Effect<number, E>) =>
    getOrFillJson(store, { key: "slow", ttlSeconds: 30, codec, factory });

  await Effect.gen(function* () {
    const finish = yield* Deferred.make<number>();
    const owner = yield* Effect.forkChild(fill(Deferred.await(finish)));

    const waiter = yield* Effect.forkChild(
      fill(Effect.sync(() => ++waiterFills)),
    );

    yield* TestClock.adjust("2150 millis");
    expect(waiter.pollUnsafe()).toBeUndefined();

    yield* Deferred.succeed(finish, 1);
    expect(yield* Fiber.join(owner)).toBe(1);
    yield* TestClock.adjust("50 millis");
    expect(yield* Fiber.join(waiter)).toBe(1);
  }).pipe(Effect.provide(TestClock.layer()), Effect.runPromise);

  expect(waiterFills).toBe(0);
});
