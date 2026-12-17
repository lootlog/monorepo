import { expect, test } from "bun:test";
import { Effect, Metric } from "effect";
import { TestClock } from "effect/testing";
import {
  processCpuUtilization,
  processEventLoopDelay,
  processHeapUsage,
  processMemoryUsage,
  serviceUp,
  startRuntimeMetrics,
} from "../src/runtime-metrics.js";

const delaySamples = Metric.value(processEventLoopDelay).pipe(
  Effect.map(({ count }) => count),
);

test("idle processes emit runtime measurements and stop sampling when their scope closes", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const before = yield* delaySamples;

      yield* Effect.scoped(
        Effect.gen(function* () {
          yield* startRuntimeMetrics;
          expect((yield* Metric.value(serviceUp)).value).toBe(1);
          expect(
            (yield* Metric.value(processMemoryUsage)).value,
          ).toBeGreaterThan(0);
          expect((yield* Metric.value(processHeapUsage)).value).toBeGreaterThan(
            0,
          );

          yield* TestClock.adjust("10 seconds");

          expect(yield* delaySamples).toBe(before + 10);
          const delay = yield* Metric.value(processEventLoopDelay);
          expect(delay.max).toBe(0);
          const cpu = (yield* Metric.value(processCpuUtilization)).value;
          expect(Number.isFinite(cpu)).toBe(true);
          expect(cpu).toBeGreaterThan(0);
        }),
      );

      const stopped = yield* delaySamples;
      yield* TestClock.adjust("5 seconds");
      expect(yield* delaySamples).toBe(stopped);
    }).pipe(Effect.provide(TestClock.layer())),
  );
});
