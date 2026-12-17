import { expect, test } from "bun:test";
import { Deferred, Effect, Scope } from "effect";
import { Redis } from "effect/persistence";
import { RedisGatewayStore } from "./redis-store.js";

type Subscribe = Parameters<typeof Redis.make>[0]["subscribe"];

const subscribedStore = Effect.fnUntraced(function* (subscribe: Subscribe) {
  const redis = yield* Redis.make({
    send: <A>(command: string) =>
      command === "GET"
        ? // SAFETY: the only GET reads the federation sequence counter,
          // which is absent (null) before the first publication.
          Effect.succeed(null as A)
        : Effect.die("Unexpected Redis command"),
    subscribe,
    connect: Effect.die("Unexpected dedicated Redis connection"),
  });

  const scope = yield* Effect.scope;

  return new RedisGatewayStore(
    redis,
    { keyPrefix: "test" },
    Effect.runPromise,
    (_label, task) => {
      Effect.runFork(task.pipe(Effect.forkIn(scope)));
    },
  );
});

const frame = (channel: string, index: number): Redis.RedisMessage => ({
  channel,
  message: JSON.stringify({
    id: String(index),
    sourceInstanceId: "other",
    event: "test",
  }),
});

test("federation backlog yields to the event loop while preserving order and isolating malformed messages", async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        let enqueue: (message: Redis.RedisMessage) => void = () => {
          throw new Error("not subscribed");
        };

        const store = yield* subscribedStore((_channel, onMessage) =>
          Effect.sync(() => {
            enqueue = onMessage;

            return Effect.never;
          }),
        );

        const scope = yield* Effect.scope;
        const received: string[] = [];
        const drained = Promise.withResolvers<void>();
        const timerFired = Promise.withResolvers<number>();
        let timer: ReturnType<typeof setImmediate> | undefined;
        yield* Scope.addFinalizer(
          scope,
          Effect.sync(() => clearImmediate(timer)),
        );
        yield* Effect.promise(() =>
          store.subscribe((message) => {
            received.push(message.id);

            if (received.length === 256) drained.resolve();

            if (received.length !== 1) return;
            timer = setImmediate(() => timerFired.resolve(received.length));
          }),
        );

        for (let index = 0; index < 256; index++) {
          enqueue(frame(store.channel, index));
          enqueue({ channel: store.channel, message: "{" });
        }

        const countAtTimer = yield* Effect.promise(() => timerFired.promise);
        yield* Effect.promise(() => drained.promise);
        expect(received).toEqual(
          Array.from({ length: 256 }, (_, index) => String(index)),
        );
        expect(countAtTimer).toBeLessThan(256);
      }),
    ),
  );
});

test("a dropped subscriber reports the interruption before delivering its whole backlog", async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        let enqueue: (message: Redis.RedisMessage) => void = () => {
          throw new Error("not subscribed");
        };

        let disconnect: () => void = () => {
          throw new Error("not subscribed");
        };

        const store = yield* subscribedStore((_channel, onMessage) =>
          Effect.gen(function* () {
            const terminal = yield* Deferred.make<void, Redis.RedisError>();
            enqueue = onMessage;
            disconnect = () =>
              Deferred.doneUnsafe(
                terminal,
                new Redis.RedisError({ cause: "connection closed" }),
              );

            // @effect-diagnostics-next-line returnEffectInGen:off -- the fake connection returns its lifetime as an Effect for the store to run
            return Deferred.await(terminal);
          }),
        );

        const backlog = 4_096;
        let received = 0;
        const delivered = Promise.withResolvers<void>();
        const lost = Promise.withResolvers<number>();

        yield* Effect.promise(() =>
          store.subscribe(
            () => {
              received++;

              if (received === backlog) delivered.resolve();
            },
            (state) => {
              if (state === "interrupted") lost.resolve(received);
            },
          ),
        );

        for (let index = 0; index < backlog; index++)
          enqueue(frame(store.channel, index));
        disconnect();

        expect(yield* Effect.promise(() => lost.promise)).toBeLessThan(backlog);
        yield* Effect.promise(() => delivered.promise);
      }),
    ),
  );
});
