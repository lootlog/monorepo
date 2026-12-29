import { expect, test } from "bun:test";
import { Clock, Effect, Fiber, Layer, Random, Result } from "effect";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import { TestClock } from "effect/testing";
import { boundedHttpGet } from "../src/bounded-http-get.js";

const run = (
  fetchResponse: (...args: Parameters<typeof fetch>) => Promise<Response>,
  retries = 2,
  timeoutMilliseconds = 3000,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient;

      return yield* boundedHttpGet({
        client,
        url: "https://example.invalid",
        retries,
        timeoutMilliseconds,
        operationId: "test",
        adapter: "test",
        failure: (reason, retryable, status) => ({ reason, retryable, status }),
        decode: (body, status) => ({
          body: new TextDecoder().decode(body),
          status,
        }),
      }).pipe(Effect.result);
    }).pipe(
      Effect.timeout(1000),
      Effect.provide(
        FetchHttpClient.layer.pipe(
          Layer.provide(
            Layer.succeed(
              FetchHttpClient.Fetch,
              Object.assign(fetchResponse, {
                preconnect: globalThis.fetch.preconnect,
              }),
            ),
          ),
        ),
      ),
    ),
  );

test("cancels stalled response bodies before retrying within the caller's budget", async () => {
  const signals: AbortSignal[] = [];
  let calls = 0;
  let cancellations = 0;

  const result = await run(
    (_input, init) => {
      calls++;

      if (init?.signal) signals.push(init.signal);

      return Promise.resolve(
        new Response(
          new ReadableStream<Uint8Array>({
            cancel() {
              cancellations++;
            },
          }),
        ),
      );
    },
    2,
    20,
  );

  expect(result).toMatchObject({
    failure: { reason: "timeout", retryable: true },
  });
  expect(calls).toBe(3);
  expect(cancellations).toBe(3);
  expect(signals).toHaveLength(3);
  expect(signals.every((signal) => signal.aborted)).toBe(true);
});

test.each([
  { status: 503, calls: 4, retryable: true },
  { status: 404, calls: 1, retryable: false },
])(
  "aborts rejected $status responses with the caller's retry budget",
  async (expected) => {
    let calls = 0;
    const signals: AbortSignal[] = [];

    const result = await run((_input, init) => {
      calls++;

      if (init?.signal) signals.push(init.signal);

      return Promise.resolve(
        new Response(new ReadableStream<Uint8Array>(), {
          status: expected.status,
        }),
      );
    }, 3);

    expect(calls).toBe(expected.calls);
    expect(signals).toHaveLength(expected.calls);
    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(Result.isFailure(result)).toBe(true);
    expect(result).toMatchObject({
      failure: {
        reason: "status",
        retryable: expected.retryable,
        status: expected.status,
      },
    });
  },
);

test("waits a growing backoff between retries instead of repeating a failed burst immediately", async () => {
  const attemptedAt: number[] = [];

  await Effect.runPromise(
    Effect.gen(function* () {
      const request = yield* boundedHttpGet({
        client: HttpClient.make((request) =>
          Clock.currentTimeMillis.pipe(
            Effect.map((now) => {
              attemptedAt.push(now);

              return HttpClientResponse.fromWeb(
                request,
                new Response(null, { status: 503 }),
              );
            }),
          ),
        ),
        url: "https://example.invalid",
        retries: 2,
        timeoutMilliseconds: 3000,
        operationId: "test",
        adapter: "test",
        failure: (reason, retryable, status) => ({ reason, retryable, status }),
        decode: () => undefined,
      }).pipe(Effect.result, Effect.forkChild);

      yield* TestClock.adjust("1 second");
      yield* Fiber.join(request);
    }).pipe(
      Effect.provideService(Random.Random, {
        nextDoubleUnsafe: () => 0.999,
        nextIntUnsafe: () => 0,
      }),
      Effect.provide(TestClock.layer()),
    ),
  );

  expect(attemptedAt.map(Math.round)).toEqual([0, 100, 300]);
});

test("cancels an oversized open stream without reading further or retrying", async () => {
  let calls = 0;
  let reads = 0;
  let cancellations = 0;
  const signals: AbortSignal[] = [];

  const result = await run((_input, init) => {
    calls++;

    if (init?.signal) signals.push(init.signal);

    return Promise.resolve(
      new Response(
        new ReadableStream<Uint8Array>(
          {
            pull(controller) {
              reads++;

              if (reads <= 2) controller.enqueue(new Uint8Array(512 * 1024));

              if (reads === 3) controller.enqueue(new Uint8Array(1));
            },
            cancel() {
              cancellations++;
            },
          },
          { highWaterMark: 0 },
        ),
        { headers: { "content-length": "1" } },
      ),
    );
  });

  expect(calls).toBe(1);
  expect(reads).toBe(3);
  expect(cancellations).toBe(1);
  expect(signals).toHaveLength(1);
  expect(signals.every((signal) => signal.aborted)).toBe(true);
  expect(Result.isFailure(result)).toBe(true);
  expect(result).toMatchObject({
    failure: {
      reason: "response-too-large",
      retryable: false,
    },
  });
});

test("decodes a chunked body exactly at the byte limit, including split UTF-8 and empty chunks", async () => {
  const body = "ą".repeat(512 * 1024);
  const bytes = new TextEncoder().encode(body);

  const result = await run(() =>
    Promise.resolve(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(bytes.subarray(0, 1));
            controller.enqueue(new Uint8Array(0));
            controller.enqueue(bytes.subarray(1, 100));
            controller.enqueue(bytes.subarray(100));
            controller.close();
          },
        }),
      ),
    ),
  );

  expect(result).toMatchObject({ success: { body, status: 200 } });
});

test("decodes a response with no body as empty bytes", async () => {
  const result = await run(() =>
    Promise.resolve(new Response(null, { status: 204 })),
  );

  expect(result).toMatchObject({ success: { body: "", status: 204 } });
});

test("fails without retrying when the body of a successful response breaks", async () => {
  let calls = 0;

  const result = await run(() => {
    calls++;

    return Promise.resolve(
      new Response(
        new ReadableStream<Uint8Array>({
          pull(controller) {
            controller.error(new Error("response connection reset"));
          },
        }),
        { status: 200 },
      ),
    );
  });

  expect(calls).toBe(1);
  expect(result).toMatchObject({
    failure: {
      reason: "invalid-response",
      retryable: false,
    },
  });
});
