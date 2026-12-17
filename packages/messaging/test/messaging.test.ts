import { describe, expect, mock, test } from "bun:test";
import {
  deadLetterRoutingKey,
  RabbitRoutingKey,
  retryRoutingKey,
} from "@lootlog/protocol/rabbit/topology";
import type { ConsumeMessage, Options } from "amqplib";
import { Cause, Deferred, Effect, Fiber, Logger, References } from "effect";
import {
  RabbitMessaging,
  UnprocessableDelivery,
  type RabbitChannel,
  type RabbitDelivery,
} from "../src/messaging.ts";

type Confirm = NonNullable<Parameters<RabbitChannel["publish"]>[4]>;

const makeMessage = (): ConsumeMessage => ({
  content: Buffer.from('{"ok":true}'),
  fields: {
    consumerTag: "consumer-1",
    deliveryTag: 1,
    redelivered: false,
    exchange: "default",
    routingKey: RabbitRoutingKey.GUILDS_LOOTS_CREATE,
  },
  properties: {
    contentType: "application/json",
    contentEncoding: undefined,
    headers: {},
    deliveryMode: 2,
    priority: undefined,
    correlationId: undefined,
    replyTo: undefined,
    expiration: undefined,
    messageId: "message-1",
    timestamp: undefined,
    type: undefined,
    userId: undefined,
    appId: undefined,
    clusterId: undefined,
  },
});

const makeChannel = () => {
  let consumer: ((message: ConsumeMessage | null) => void) | undefined;
  const settlements: Array<ReturnType<typeof Promise.withResolvers<void>>> = [];
  let settledCount = 0;

  const settlement = (index: number) =>
    (settlements[index] ??= Promise.withResolvers<void>());

  const settle = () => settlement(settledCount++).resolve();

  const ack = mock((_message: ConsumeMessage) => {
    settle();
  });

  const nack = mock(
    (_message: ConsumeMessage, _allUpTo?: boolean, _requeue?: boolean) => {
      settle();
    },
  );

  const publish = mock(
    (
      _exchange: string,
      _routingKey: string,
      _content: Buffer,
      _options?: Options.Publish,
      confirm?: Confirm,
    ) => {
      confirm?.(null, {});

      return true;
    },
  );

  const cancel = mock((consumerTag: string) =>
    Promise.resolve({ consumerTag }),
  );

  const channel: RabbitChannel = {
    ack,
    assertExchange: () => Promise.resolve({ exchange: "default" }),
    assertQueue: (queue) =>
      Promise.resolve({ queue, messageCount: 0, consumerCount: 0 }),
    bindQueue: () => Promise.resolve({}),
    cancel,
    close: () => Promise.resolve(),
    consume: (_queue, callback) => {
      consumer = callback;

      return Promise.resolve({ consumerTag: "consumer-1" });
    },
    nack,
    prefetch: () => Promise.resolve({}),
    publish,
  };

  return {
    channel,
    ack,
    nack,
    publish,
    cancel,
    dispatch: (message: ConsumeMessage) => consumer?.(message),
    settled: (deliveries: number) =>
      Effect.promise(() => settlement(deliveries - 1).promise),
  };
};

const runWithChannel = <A, E>(
  channel: RabbitChannel,
  effect: Effect.Effect<A, E, RabbitMessaging>,
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(RabbitMessaging.layerFromChannel(channel)),
      Effect.scoped,
    ),
  );

describe("RabbitMessaging", () => {
  test("publishes persistent messages and waits for confirmation", async () => {
    const { channel, publish } = makeChannel();

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.publish({
          routingKey: RabbitRoutingKey.GUILDS_LOOTS_CREATE,
          content: new TextEncoder().encode('{"version":2}'),
        });
      }),
    );

    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish.mock.calls[0]?.[0]).toBe("default");
    expect(publish.mock.calls[0]?.[1]).toBe("guilds.loots.create");
    expect(publish.mock.calls[0]?.[3]).toMatchObject({ persistent: true });
  });

  test("acks a successful delivery", async () => {
    const { channel, ack, dispatch, settled } = makeChannel();

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: { strategy: "requeue" },
          },
          (_delivery: RabbitDelivery) => Effect.void,
        );
        dispatch(makeMessage());
        yield* settled(1);
      }),
    );

    expect(ack).toHaveBeenCalledTimes(1);
  });

  test("starts a separate trace for each delivery", async () => {
    const { channel, dispatch, settled } = makeChannel();
    const deliveryTraceIds: string[] = [];

    const startupTraceId = await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: { strategy: "requeue" },
          },
          (_delivery: RabbitDelivery) =>
            Effect.currentSpan.pipe(
              Effect.map((span) => {
                deliveryTraceIds.push(span.traceId);
              }),
              Effect.orDie,
            ),
        );
        dispatch(makeMessage());
        dispatch(makeMessage());
        yield* settled(2);

        return (yield* Effect.currentSpan).traceId;
      }).pipe(Effect.orDie, Effect.withSpan("startup")),
    );

    expect(deliveryTraceIds).toHaveLength(2);
    expect(new Set([startupTraceId, ...deliveryTraceIds]).size).toBe(3);
  });

  test("requeues a failed delivery when requested", async () => {
    const { channel, nack, dispatch, settled } = makeChannel();

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: { strategy: "requeue" },
          },
          () => Effect.fail("failed"),
        );
        dispatch(makeMessage());
        yield* settled(1);
      }),
    );

    expect(nack).toHaveBeenCalledWith(expect.anything(), false, true);
  });

  test("requeues synchronous handler throws", async () => {
    const { channel, nack, dispatch, settled } = makeChannel();

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: { strategy: "requeue" },
          },
          () => {
            throw new Error("malformed delivery");
          },
        );
        expect(() => dispatch(makeMessage())).not.toThrow();
        yield* settled(1);
      }),
    );

    expect(nack).toHaveBeenCalledWith(expect.anything(), false, true);
  });

  test("requeues handler defects", async () => {
    const { channel, nack, dispatch, settled } = makeChannel();

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: { strategy: "requeue" },
          },
          () => Effect.die("malformed delivery"),
        );
        dispatch(makeMessage());
        yield* settled(1);
      }),
    );

    expect(nack).toHaveBeenCalledWith(expect.anything(), false, true);
  });

  test("dead-letters a failed delivery through broker nack", async () => {
    const { channel, nack, publish, dispatch, settled } = makeChannel();

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: { strategy: "nack" },
          },
          () => Effect.fail("failed"),
        );
        dispatch(makeMessage());
        yield* settled(1);
      }),
    );

    expect(nack).toHaveBeenCalledWith(expect.anything(), false, false);
    expect(publish).not.toHaveBeenCalled();
  });

  test("routes failures through retry and then the dead-letter exchange", async () => {
    const { channel, ack, publish, dispatch, settled } = makeChannel();

    const logs: Array<{
      readonly logLevel: string;
      readonly cause: string;
      readonly annotations: unknown;
    }> = [];

    const logger = Logger.make(({ logLevel, cause, fiber }) => {
      logs.push({
        logLevel,
        cause: Cause.pretty(cause),
        annotations: fiber.getRef(References.CurrentLogAnnotations),
      });
    });

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: {
              strategy: "retry",
              maxRetries: 1,
              retryRoutingKey: retryRoutingKey(
                RabbitRoutingKey.GUILDS_LOOTS_CREATE,
              ),
              deadLetterRoutingKey: deadLetterRoutingKey(
                RabbitRoutingKey.GUILDS_LOOTS_CREATE,
              ),
            },
          },
          () => Effect.fail(new Error("update does not match its source")),
        );

        dispatch(makeMessage());
        yield* settled(1);

        const exhausted = makeMessage();
        exhausted.properties.headers = { "x-lootlog-retry-count": 1 };
        dispatch(exhausted);
        yield* settled(2);
      }).pipe(Effect.provide(Logger.layer([logger]))),
    );

    expect(logs).toMatchObject([
      {
        logLevel: "Warn",
        cause: expect.stringContaining("update does not match its source"),
        annotations: {
          queue: "test-queue",
          messageId: "message-1",
          retryCount: 0,
          disposition: "retry",
        },
      },
      {
        logLevel: "Error",
        cause: expect.stringContaining("update does not match its source"),
        annotations: { retryCount: 1, disposition: "dead-letter" },
      },
    ]);

    expect(publish.mock.calls[0]?.[0]).toBe("retry");
    expect(publish.mock.calls[0]?.[1]).toBe("guilds.loots.create.retry");
    expect(publish.mock.calls[1]?.[0]).toBe("dlx");
    expect(publish.mock.calls[1]?.[1]).toBe("guilds.loots.create.dlq");
    expect(ack).toHaveBeenCalledTimes(2);
  });

  test("dead-letters an unprocessable delivery without retrying it", async () => {
    const { channel, ack, publish, dispatch, settled } = makeChannel();

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: {
              strategy: "retry",
              maxRetries: 3,
              retryRoutingKey: retryRoutingKey(
                RabbitRoutingKey.GUILDS_LOOTS_CREATE,
              ),
              deadLetterRoutingKey: deadLetterRoutingKey(
                RabbitRoutingKey.GUILDS_LOOTS_CREATE,
              ),
            },
          },
          () => new UnprocessableDelivery({ cause: "invalid payload" }),
        );
        dispatch(makeMessage());
        yield* settled(1);
      }),
    );

    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish.mock.calls[0]?.[0]).toBe("dlx");
    expect(publish.mock.calls[0]?.[1]).toBe("guilds.loots.create.dlq");
    expect(ack).toHaveBeenCalledTimes(1);
  });

  test("rejects an unprocessable delivery instead of requeueing it", async () => {
    const { channel, nack, dispatch, settled } = makeChannel();

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: { strategy: "requeue" },
          },
          () => new UnprocessableDelivery({ cause: "invalid payload" }),
        );
        dispatch(makeMessage());
        yield* settled(1);
      }),
    );

    expect(nack).toHaveBeenCalledWith(expect.anything(), false, false);
  });

  test("interrupts in-flight deliveries when the consumer is cancelled", async () => {
    const { channel, cancel, nack, dispatch } = makeChannel();
    let interrupted = false;

    await runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;

        const consumer = yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: { strategy: "requeue" },
          },
          () =>
            Effect.never.pipe(
              Effect.onInterrupt(() =>
                Effect.sync(() => {
                  interrupted = true;
                }),
              ),
            ),
        );

        dispatch(makeMessage());
        yield* Effect.yieldNow;
        yield* consumer.cancel;
      }),
    );

    expect(cancel).toHaveBeenCalledWith("consumer-1");
    expect(nack).toHaveBeenCalledWith(expect.anything(), false, true);
    expect(interrupted).toBe(true);
  });

  test("interrupts in-flight deliveries when broker cancellation fails", async () => {
    const { channel, cancel, dispatch } = makeChannel();
    let interrupted = false;
    cancel.mockImplementation(() =>
      Promise.reject(new Error("broker unavailable")),
    );

    const result = await Effect.runPromiseExit(
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;

        const consumer = yield* messaging.consume(
          {
            queue: "test-queue",
            failurePolicy: { strategy: "requeue" },
          },
          () =>
            Effect.never.pipe(
              Effect.onInterrupt(() =>
                Effect.sync(() => {
                  interrupted = true;
                }),
              ),
            ),
        );

        dispatch(makeMessage());
        yield* Effect.yieldNow;
        yield* consumer.cancel;
      }).pipe(
        Effect.provide(RabbitMessaging.layerFromChannel(channel)),
        Effect.scoped,
      ),
    );

    expect(result._tag).toBe("Failure");
    expect(interrupted).toBe(true);
  });
});

test("closing the consumer scope cancels the broker subscription exactly once", async () => {
  const { channel, cancel } = makeChannel();
  await runWithChannel(
    channel,
    Effect.gen(function* () {
      const messaging = yield* RabbitMessaging;

      const consumer = yield* messaging.consume(
        { queue: "test", failurePolicy: { strategy: "requeue" } },
        () => Effect.void,
      );

      yield* consumer.cancel;
    }),
  );
  expect(cancel).toHaveBeenCalledTimes(1);
  cancel.mockClear();
  await runWithChannel(
    channel,
    Effect.gen(function* () {
      const messaging = yield* RabbitMessaging;
      yield* messaging.consume(
        { queue: "test", failurePolicy: { strategy: "requeue" } },
        () => Effect.void,
      );
    }),
  );
  expect(cancel).toHaveBeenCalledTimes(1);
});

test("a broker confirmation failure is not reported as published", async () => {
  const { channel, publish } = makeChannel();
  publish.mockImplementation((_exchange, _key, _content, _options, confirm) => {
    confirm?.(new Error("broker rejected message"), {});

    return true;
  });

  await expect(
    runWithChannel(
      channel,
      Effect.gen(function* () {
        const messaging = yield* RabbitMessaging;
        yield* messaging.publish({
          routingKey: RabbitRoutingKey.GUILDS_LOOTS_CREATE,
          content: new Uint8Array(),
        });
      }),
    ),
  ).rejects.toMatchObject({ operation: "publish" });
});

test("a buffered publish settles independently of an earlier pending or rejected message", async () => {
  const { channel, publish } = makeChannel();
  const confirmations: Confirm[] = [];
  const firstPublished = Promise.withResolvers<void>();
  const secondPublished = Promise.withResolvers<void>();
  let firstSettled = false;

  publish.mockImplementation((_exchange, _key, _content, _options, confirm) => {
    if (confirm) confirmations.push(confirm);

    if (publish.mock.calls.length === 1) firstPublished.resolve();
    else secondPublished.resolve();

    return false;
  });

  const send = Effect.gen(function* () {
    const messaging = yield* RabbitMessaging;
    yield* messaging.publish({
      routingKey: RabbitRoutingKey.GUILDS_LOOTS_CREATE,
      content: new Uint8Array(),
    });
  }).pipe(Effect.exit);

  const first = runWithChannel(channel, send).then((result) => {
    firstSettled = true;

    return result;
  });

  await firstPublished.promise;

  const second = runWithChannel(channel, send);
  await secondPublished.promise;

  confirmations[1]?.(null, {});
  expect((await second)._tag).toBe("Success");
  expect(firstSettled).toBe(false);
  confirmations[0]?.(new Error("first message rejected"), {});
  expect((await first)._tag).toBe("Failure");
  expect(publish).toHaveBeenCalledTimes(2);
});

test("a rejected retry publication requeues the original delivery without acknowledging it", async () => {
  const { channel, ack, nack, publish, dispatch } = makeChannel();
  const requeued = Promise.withResolvers<void>();
  publish.mockImplementation((_exchange, _key, _content, _options, confirm) => {
    confirm?.(new Error("channel closed"), {});

    return true;
  });
  nack.mockImplementation(() => requeued.resolve());

  await runWithChannel(
    channel,
    Effect.gen(function* () {
      const messaging = yield* RabbitMessaging;
      yield* messaging.consume(
        {
          queue: "test-queue",
          failurePolicy: {
            strategy: "retry",
            maxRetries: 1,
            retryRoutingKey: retryRoutingKey(
              RabbitRoutingKey.GUILDS_LOOTS_CREATE,
            ),
            deadLetterRoutingKey: deadLetterRoutingKey(
              RabbitRoutingKey.GUILDS_LOOTS_CREATE,
            ),
          },
        },
        () => Effect.fail("handler failed"),
      );
      dispatch(makeMessage());
      yield* Effect.promise(() => requeued.promise);
    }),
  );

  expect(nack).toHaveBeenCalledWith(expect.anything(), false, true);
  expect(ack).not.toHaveBeenCalled();
});

test("interruption while the broker registers a consumer still cancels it", async () => {
  const { channel, cancel } = makeChannel();
  const started = Deferred.makeUnsafe<void>();
  const registration = Promise.withResolvers<{ consumerTag: string }>();

  const delayedChannel = {
    ...channel,
    consume: () => {
      Deferred.doneUnsafe(started, Effect.void);

      return registration.promise;
    },
  };

  const fiber = Effect.runFork(
    Effect.gen(function* () {
      const messaging = yield* RabbitMessaging;
      yield* messaging.consume(
        { queue: "test", failurePolicy: { strategy: "requeue" } },
        () => Effect.void,
      );
      yield* Effect.never;
    }).pipe(
      Effect.provide(RabbitMessaging.layerFromChannel(delayedChannel)),
      Effect.scoped,
    ),
  );

  await Effect.runPromise(Deferred.await(started));
  const interruption = Effect.runFork(Fiber.interrupt(fiber));
  registration.resolve({ consumerTag: "delayed" });
  await Effect.runPromise(Fiber.join(interruption));
  expect(cancel).toHaveBeenCalledWith("delayed");
});

test("scope closure retries a cancellation that previously failed", async () => {
  const { channel, cancel } = makeChannel();
  cancel.mockRejectedValueOnce(new Error("cancel failed"));
  await runWithChannel(
    channel,
    Effect.gen(function* () {
      const messaging = yield* RabbitMessaging;

      const consumer = yield* messaging.consume(
        { queue: "test", failurePolicy: { strategy: "requeue" } },
        () => Effect.void,
      );

      yield* consumer.cancel.pipe(Effect.ignore);
    }),
  );
  expect(cancel).toHaveBeenCalledTimes(2);
});
