// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type {
  RuntimeEventEnvelope,
  RuntimePacketEnvelope,
  RuntimePacketHandler,
  RuntimeEventHandler,
} from "./runtime.types";
import { RuntimeEventPipeline } from "./runtime-event-pipeline";
import type { RuntimeStateProjection } from "./runtime-state-projection";

type PipelineDependencies = NonNullable<
  ConstructorParameters<typeof RuntimeEventPipeline>[0]
>;

const emptyIngress = Object.freeze({
  game: null,
  intent: null,
  npcsById: Object.freeze({}),
  othersById: Object.freeze({}),
});

function createEnvelope(sequence: number): RuntimePacketEnvelope {
  return Object.freeze({
    factCount: 0,
    ingress: emptyIngress,
    observedAt: sequence,
    raw: { h: { x: sequence } },
    sequence,
  });
}

describe("RuntimeEventPipeline", () => {
  it.for([
    { costMs: 0, tasks: 1 },
    { costMs: 5, tasks: 2 },
  ])(
    "dispatches packets in order after Margonem returns across $tasks task(s)",
    ({ costMs, tasks }, { onTestFinished }) => {
      let now = 0;
      const clock = vi.spyOn(performance, "now").mockImplementation(() => now);
      onTestFinished(() => {
        clock.mockRestore();
      });
      const order: string[] = [];
      const scheduled: Array<() => void> = [];
      let applied: RuntimePacketHandler | undefined;

      const projection = {
        apply: vi.fn<(envelope: RuntimeEventEnvelope) => void>(
          (envelope: RuntimeEventEnvelope) => {
            order.push(`project:${envelope.sequence}`);
          },
        ),
        captureIngress: vi.fn<RuntimeStateProjection["captureIngress"]>(
          (envelope: RuntimeEventEnvelope) => {
            order.push(`ingress:${envelope.sequence}`);

            return envelope;
          },
        ),
      };

      const pipeline = new RuntimeEventPipeline({
        bridge: {
          subscribeApplied: (handler) => {
            applied = handler;

            return vi.fn<() => void>();
          },
        },
        projection,
        schedule: (callback) => {
          scheduled.push(callback);

          return scheduled.length;
        },
        cancel: vi.fn<NonNullable<PipelineDependencies["cancel"]>>(),
      });

      pipeline.setProcessor((envelope) => {
        now += costMs;
        order.push(`dispatch:${envelope.sequence}`);
      });
      pipeline.install();
      pipeline.setReady(true);

      order.push("margonem:start");
      applied?.(createEnvelope(1));
      applied?.(createEnvelope(2));
      order.push("margonem:return");

      expect(order).toEqual(["margonem:start", "margonem:return"]);
      expect(scheduled).toHaveLength(1);

      scheduled[0]?.();

      expect(scheduled).toHaveLength(tasks);
      expect(order.at(-1)).toBe(tasks === 2 ? "dispatch:1" : "dispatch:2");
      scheduled[1]?.();

      expect(order).toEqual([
        "margonem:start",
        "margonem:return",
        "ingress:1",
        "project:1",
        "dispatch:1",
        "ingress:2",
        "project:2",
        "dispatch:2",
      ]);
    },
  );

  it("buffers applied events until the initial snapshot is ready", () => {
    const scheduled: Array<() => void> = [];
    let applied: RuntimePacketHandler | undefined;
    const processor = vi.fn<RuntimeEventHandler>();

    const pipeline = new RuntimeEventPipeline({
      bridge: {
        subscribeApplied: (handler) => {
          applied = handler;

          return vi.fn<() => void>();
        },
      },
      projection: {
        apply: vi.fn<RuntimeStateProjection["apply"]>(),
        captureIngress: (envelope) => envelope,
      },
      schedule: (callback) => {
        scheduled.push(callback);

        return scheduled.length;
      },
      cancel: vi.fn<NonNullable<PipelineDependencies["cancel"]>>(),
    });

    pipeline.setProcessor(processor);
    pipeline.install();

    applied?.(createEnvelope(1));
    expect(scheduled).toHaveLength(0);

    pipeline.setReady(true);
    expect(scheduled).toHaveLength(1);
    scheduled[0]?.();
    expect(processor).toHaveBeenCalledOnce();
  });

  it("drops the whole buffer after overflowing before initialization", () => {
    let applied: RuntimePacketHandler | undefined;
    const processor = vi.fn<RuntimeEventHandler>();
    const onOverflow = vi.fn<() => void>();

    const pipeline = new RuntimeEventPipeline({
      bridge: {
        subscribeApplied: (handler) => {
          applied = handler;

          return vi.fn<() => void>();
        },
      },
      onOverflow,
      projection: {
        apply: vi.fn<RuntimeStateProjection["apply"]>(),
        captureIngress: (envelope) => envelope,
      },
    });

    pipeline.setProcessor(processor);
    pipeline.install();

    for (let sequence = 1; sequence <= 1_001; sequence += 1) {
      applied?.(createEnvelope(sequence));
    }

    applied?.(createEnvelope(1_002));
    pipeline.setReady(true);
    pipeline.flush();

    expect(onOverflow).toHaveBeenCalledOnce();
    expect(processor).not.toHaveBeenCalled();
  });

  it("continues after the processing error reporter throws", () => {
    let applied: RuntimePacketHandler | undefined;
    const projected = vi.fn<RuntimeEventHandler>();

    const processor = vi.fn<(envelope: RuntimeEventEnvelope) => void>(
      (envelope: RuntimeEventEnvelope) => {
        if (envelope.sequence === 1) {
          throw new Error("processor failed");
        }
      },
    );

    const onProcessingError = vi.fn<() => never>(() => {
      throw new Error("reporter failed");
    });

    const pipeline = new RuntimeEventPipeline({
      bridge: {
        subscribeApplied: (handler) => {
          applied = handler;

          return vi.fn<() => void>();
        },
      },
      onProcessingError,
      projection: {
        apply: vi.fn<RuntimeStateProjection["apply"]>(),
        captureIngress: (envelope) => envelope,
      },
    });

    pipeline.setProcessor(processor);
    pipeline.subscribeProjected(projected);
    pipeline.install();
    pipeline.setReady(true);

    applied?.(createEnvelope(1));
    applied?.(createEnvelope(2));

    expect(() => pipeline.flush()).not.toThrow();
    expect(processor).toHaveBeenCalledTimes(2);
    expect(projected).toHaveBeenCalledTimes(2);
    expect(onProcessingError).toHaveBeenCalledOnce();
  });

  it("defers events enqueued while the current drain task is running", () => {
    const scheduled: Array<() => void> = [];
    let applied: RuntimePacketHandler | undefined;

    const processor = vi.fn<(envelope: RuntimeEventEnvelope) => void>(
      (envelope: RuntimeEventEnvelope) => {
        if (envelope.sequence === 1) {
          applied?.(createEnvelope(2));
        }
      },
    );

    const pipeline = new RuntimeEventPipeline({
      bridge: {
        subscribeApplied: (handler) => {
          applied = handler;

          return vi.fn<() => void>();
        },
      },
      projection: {
        apply: vi.fn<RuntimeStateProjection["apply"]>(),
        captureIngress: (envelope) => envelope,
      },
      schedule: (callback) => {
        scheduled.push(callback);

        return scheduled.length;
      },
      cancel: vi.fn<NonNullable<PipelineDependencies["cancel"]>>(),
    });

    pipeline.setProcessor(processor);
    pipeline.install();
    pipeline.setReady(true);
    applied?.(createEnvelope(1));

    scheduled[0]?.();

    expect(processor).toHaveBeenCalledOnce();
    expect(scheduled).toHaveLength(2);

    scheduled[1]?.();

    expect(processor).toHaveBeenCalledTimes(2);
  });

  it("hands events to the latest processor and ignores a stale release", () => {
    let applied: RuntimePacketHandler | undefined;
    const firstProcessor = vi.fn<RuntimeEventHandler>();
    const secondProcessor = vi.fn<RuntimeEventHandler>();

    const pipeline = new RuntimeEventPipeline({
      bridge: {
        subscribeApplied: (handler) => {
          applied = handler;

          return vi.fn<() => void>();
        },
      },
      projection: {
        apply: vi.fn<RuntimeStateProjection["apply"]>(),
        captureIngress: (envelope) => envelope,
      },
    });

    const releaseFirst = pipeline.setProcessor(firstProcessor);
    const releaseSecond = pipeline.setProcessor(secondProcessor);
    pipeline.install();
    pipeline.setReady(true);

    applied?.(createEnvelope(1));
    pipeline.flush();
    expect(secondProcessor).toHaveBeenCalledOnce();
    expect(firstProcessor).not.toHaveBeenCalled();

    expect(releaseFirst()).toBe(false);
    applied?.(createEnvelope(2));
    pipeline.flush();
    expect(secondProcessor).toHaveBeenCalledTimes(2);

    expect(releaseSecond()).toBe(true);
    applied?.(createEnvelope(3));
    pipeline.flush();
    expect(secondProcessor).toHaveBeenCalledTimes(2);
  });
});
