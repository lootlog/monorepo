import { describe, expect, it } from "bun:test";
import { Deferred, Effect, Fiber } from "effect";
import { makeInFlight } from "../src/in-flight.js";

describe("makeInFlight", () => {
  it("runs one computation for concurrent callers of a key and a new one afterwards", async () => {
    const inFlight = makeInFlight<number, string>();
    let runs = 0;

    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const release = yield* Deferred.make<void>();

        const compute = Effect.suspend(() => {
          runs += 1;

          return Effect.as(Deferred.await(release), runs);
        });

        const [first, second, other] = yield* Effect.all(
          [
            inFlight("user:2026", compute),
            inFlight("user:2026", compute),
            inFlight("user:2025", compute),
            Deferred.succeed(release, undefined),
          ],
          { concurrency: "unbounded" },
        );

        return {
          shared: [first, second],
          other,
          afterwards: yield* inFlight("user:2026", compute),
        };
      }),
    );

    expect(result.shared).toEqual([1, 1]);
    expect(result.other).toBe(2);
    expect(result.afterwards).toBe(3);
  });

  it("keeps a shared read alive when the first caller disconnects", async () => {
    const inFlight = makeInFlight<number, never>();

    const value = await Effect.runPromise(
      Effect.gen(function* () {
        const started = yield* Deferred.make<void>();
        const release = yield* Deferred.make<number>();

        const first = yield* inFlight(
          "guild",
          Deferred.succeed(started, undefined).pipe(
            Effect.andThen(Deferred.await(release)),
          ),
        ).pipe(Effect.forkChild);

        yield* Deferred.await(started);
        yield* Fiber.interrupt(first);

        const next = yield* inFlight("guild", Effect.succeed(2)).pipe(
          Effect.forkChild({ startImmediately: true }),
        );

        yield* Deferred.succeed(release, 1);

        return yield* Fiber.join(next);
      }),
    );

    expect(value).toBe(1);
  });

  it("hands a failure to every waiting caller and frees the key", async () => {
    const inFlight = makeInFlight<number, string>();

    const outcome = await Effect.runPromise(
      Effect.gen(function* () {
        const failures = yield* Effect.all(
          [
            Effect.flip(inFlight("guild", Effect.fail("down"))),
            Effect.flip(inFlight("guild", Effect.fail("down"))),
          ],
          { concurrency: "unbounded" },
        );

        return {
          failures,
          recovered: yield* inFlight("guild", Effect.succeed(7)),
        };
      }),
    );

    expect(outcome.failures).toEqual(["down", "down"]);
    expect(outcome.recovered).toBe(7);
  });
});
