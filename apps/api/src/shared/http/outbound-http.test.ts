import { describe, expect, it, vi } from "bun:test";
import { Effect, Fiber } from "effect";
import { httpClientFromResponses } from "../../../test/http-fixtures.js";
import { outboundHttpRequest } from "./outbound-http.js";

const request = {
  adapter: "test-adapter",
  method: "GET" as const,
  responseLimitBytes: 16,
  retryTimes: 2,
  timeout: "1 seconds" as const,
  url: "https://example.test/value",
};

const response = (body: Uint8Array<ArrayBuffer>) => new Response(body);

describe("outboundHttpRequest", () => {
  it("retries idempotent transport failures", async () => {
    let attempt = 0;

    const get = vi.fn(() => {
      attempt += 1;

      return attempt === 1
        ? Effect.fail(new Error("transport"))
        : Effect.succeed(response(new Uint8Array([1])));
    });

    await expect(
      Effect.runPromise(
        outboundHttpRequest(httpClientFromResponses(get), request),
      ),
    ).resolves.toMatchObject({ status: 200 });
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("never retries mutations without an idempotency key", async () => {
    const post = vi.fn(() => Effect.fail(new Error("transport")));

    await expect(
      Effect.runPromise(
        outboundHttpRequest(httpClientFromResponses(post), {
          ...request,
          body: "{}",
          method: "POST",
          retryTimes: 3,
        }),
      ),
    ).rejects.toMatchObject({ reason: "transport", retryable: false });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("reads the entire body at the configured byte limit", async () => {
    const bytes = new TextEncoder().encode("0123456789abcdef");

    const result = await Effect.runPromise(
      outboundHttpRequest(
        httpClientFromResponses(() => Effect.succeed(response(bytes))),
        request,
      ),
    );

    expect(new Uint8Array(result.body)).toEqual(bytes);
  });

  it("rejects responses beyond the configured byte limit", async () => {
    const get = vi.fn(() =>
      Effect.succeed(response(new Uint8Array(request.responseLimitBytes + 1))),
    );

    await expect(
      Effect.runPromise(
        outboundHttpRequest(httpClientFromResponses(get), request),
      ),
    ).rejects.toMatchObject({ reason: "response-too-large", retryable: false });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("propagates interruption to the active request", async () => {
    let interrupted = false;
    const requested = Promise.withResolvers<void>();

    const get = vi.fn(() =>
      Effect.sync(() => requested.resolve()).pipe(
        Effect.andThen(Effect.never),
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            interrupted = true;
          }),
        ),
      ),
    );

    const fiber = Effect.runFork(
      outboundHttpRequest(httpClientFromResponses(get), request),
    );

    await requested.promise;

    await Effect.runPromise(Fiber.interrupt(fiber));

    expect(interrupted).toBe(true);
  });
});
