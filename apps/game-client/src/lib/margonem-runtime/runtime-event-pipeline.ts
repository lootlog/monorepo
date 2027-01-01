import { takeEarlyCapture } from "./early-capture";
import { registerRuntimeQueue } from "@/lib/diagnostics-report";
import { decodeGameEvent, resetPacketDiagnostics } from "./decode-game-event";
import { NO_FACTS, parseRuntimeFacts } from "./runtime-event-parser";
import type {
  RuntimeEventEnvelope,
  RuntimePacketEnvelope,
  RuntimeEventHandler,
} from "./runtime.types";
import {
  margonemRuntimeBridge,
  scheduleRuntimeTeardown,
  type MargonemRuntimeBridge,
} from "./margonem-runtime-bridge";
import {
  runtimeStateProjection,
  type RuntimeStateProjection,
} from "./runtime-state-projection";

const DRAIN_BUDGET_MS = 3;

const MAX_PENDING_EVENTS = 1_000;

const MAX_PENDING_FACTS = 10_000;

type ScheduledWork = ReturnType<typeof setTimeout> | number;

type Dependencies = {
  bridge: Pick<MargonemRuntimeBridge, "subscribeApplied">;
  cancel: (work: ScheduledWork) => void;
  onOverflow?: () => void;
  onProcessingError?: (cause: unknown) => void;
  projection: Pick<RuntimeStateProjection, "apply" | "captureIngress">;
  schedule: (callback: () => void) => ScheduledWork;
};

const defaultSchedule = (callback: () => void): ScheduledWork =>
  setTimeout(callback, 0);

const defaultCancel = (work: ScheduledWork): void => {
  clearTimeout(work);
};

export class RuntimeEventPipeline {
  private readonly bridge: Dependencies["bridge"];
  private readonly cancel: Dependencies["cancel"];
  private readonly onOverflow?: Dependencies["onOverflow"];
  private readonly onProcessingError?: Dependencies["onProcessingError"];
  private readonly projection: Dependencies["projection"];
  private readonly schedule: Dependencies["schedule"];
  private readonly queue: Array<RuntimePacketEnvelope | undefined> = [];
  private readonly projectedHandlers = new Set<RuntimeEventHandler>();
  private activeProcessor: RuntimeEventHandler | null = null;
  private overflowed = false;
  private peakFacts = 0;
  private peakPackets = 0;
  private pendingFacts = 0;
  private processingErrors = 0;
  private queueHead = 0;
  private ready = false;
  private scheduledWork: ScheduledWork | null = null;
  private unsubscribeApplied: (() => void) | null = null;

  constructor(dependencies?: Partial<Dependencies>) {
    this.bridge = dependencies?.bridge ?? margonemRuntimeBridge;
    this.cancel = dependencies?.cancel ?? defaultCancel;
    this.onOverflow = dependencies?.onOverflow;
    this.onProcessingError = dependencies?.onProcessingError;
    this.projection = dependencies?.projection ?? runtimeStateProjection;
    this.schedule = dependencies?.schedule ?? defaultSchedule;
  }

  install(): void {
    this.unsubscribeApplied ??= this.bridge.subscribeApplied(this.enqueue);
  }

  getQueueHealth() {
    return {
      ready: this.ready,
      pendingPackets: this.getPendingEventCount(),
      pendingFacts: this.pendingFacts,
      peakPackets: this.peakPackets,
      peakFacts: this.peakFacts,
      overflowed: this.overflowed,
      processingErrors: this.processingErrors,
    };
  }

  setReady(ready = true): void {
    if (this.overflowed) return;
    this.ready = ready;

    if (ready) this.scheduleDrain();
  }

  setProcessor(processor: RuntimeEventHandler): () => boolean {
    this.activeProcessor = processor;

    return () => {
      if (this.activeProcessor !== processor) return false;
      this.activeProcessor = null;

      return true;
    };
  }

  subscribeProjected(handler: RuntimeEventHandler): () => void {
    this.projectedHandlers.add(handler);

    return () => this.projectedHandlers.delete(handler);
  }

  flush(): void {
    if (this.scheduledWork !== null) {
      this.cancel(this.scheduledWork);
      this.scheduledWork = null;
    }

    while (this.ready && this.getPendingEventCount() > 0) this.processNext();
  }

  disconnect(): void {
    this.unsubscribeApplied?.();
    this.unsubscribeApplied = null;

    if (this.scheduledWork !== null) this.cancel(this.scheduledWork);
    this.scheduledWork = null;
    this.ready = false;
    this.activeProcessor = null;
    this.projectedHandlers.clear();
  }

  cleanup(): void {
    this.disconnect();
    resetPacketDiagnostics();
    this.queue.length = 0;
    this.queueHead = 0;
    this.pendingFacts = 0;
    this.overflowed = false;
    this.peakFacts = 0;
    this.peakPackets = 0;
    this.processingErrors = 0;
  }

  private readonly enqueue = (envelope: RuntimePacketEnvelope): void => {
    if (this.overflowed) return;

    const nextFacts = this.pendingFacts + envelope.factCount;
    const nextPackets = this.getPendingEventCount() + 1;

    if (nextPackets > MAX_PENDING_EVENTS || nextFacts > MAX_PENDING_FACTS) {
      this.overflowed = true;
      this.ready = false;
      this.queue.length = 0;
      this.queueHead = 0;
      this.pendingFacts = 0;

      if (this.scheduledWork !== null) this.cancel(this.scheduledWork);
      this.scheduledWork = null;
      this.onOverflow?.();

      return;
    }

    this.queue.push(envelope);
    this.pendingFacts = nextFacts;
    this.peakPackets = Math.max(this.peakPackets, nextPackets);
    this.peakFacts = Math.max(this.peakFacts, nextFacts);

    if (this.ready) this.scheduleDrain();
  };

  private scheduleDrain(): void {
    if (this.scheduledWork !== null || this.getPendingEventCount() === 0) {
      return;
    }

    this.scheduledWork = this.schedule(this.drainQueue);
  }

  private readonly drainQueue = (): void => {
    this.scheduledWork = null;

    if (!this.ready) return;

    const eventsToProcess = this.getPendingEventCount();

    const deadline =
      eventsToProcess > 1 ? performance.now() + DRAIN_BUDGET_MS : 0;

    for (let index = 0; index < eventsToProcess && this.ready; index += 1) {
      this.processNext();

      if (index + 1 < eventsToProcess && performance.now() >= deadline) break;
    }

    if (this.queueHead >= MAX_PENDING_EVENTS) {
      this.queue.splice(0, this.queueHead);
      this.queueHead = 0;
    }

    if (this.ready && this.getPendingEventCount() > 0) this.scheduleDrain();
  };

  private processNext(): void {
    const envelope = this.queue[this.queueHead];

    if (!envelope) return;
    this.queue[this.queueHead] = undefined;
    this.queueHead += 1;

    if (this.queueHead === this.queue.length) {
      this.queue.length = 0;
      this.queueHead = 0;
    }

    this.pendingFacts -= envelope.factCount;

    let projectedEnvelope: RuntimeEventEnvelope;

    try {
      const raw = decodeGameEvent(envelope.raw);
      projectedEnvelope = this.projection.captureIngress(
        Object.freeze({
          raw,
          facts: envelope.factCount === 0 ? NO_FACTS : parseRuntimeFacts(raw),
          ingress: envelope.ingress,
          sequence: envelope.sequence,
          observedAt: envelope.observedAt,
        }),
      );
      this.projection.apply(projectedEnvelope);
    } catch (error) {
      this.reportProcessingError(error);

      return;
    }

    try {
      this.activeProcessor?.(projectedEnvelope);
    } catch (error) {
      this.reportProcessingError(error);
    }

    for (const handler of this.projectedHandlers) {
      try {
        handler(projectedEnvelope);
      } catch (error) {
        this.reportProcessingError(error);
      }
    }
  }

  private getPendingEventCount(): number {
    return this.queue.length - this.queueHead;
  }

  private reportProcessingError(cause: unknown): void {
    this.processingErrors += 1;

    try {
      this.onProcessingError?.(cause);
    } catch {}
  }
}

export const runtimeEventPipeline = new RuntimeEventPipeline({
  onOverflow: () =>
    scheduleRuntimeTeardown("eventOverload", "runtime event queue overflowed"),
  onProcessingError: (error) => {
    console.warn("[RuntimeEventPipeline] Failed to process event:", error);
  },
});

registerRuntimeQueue(runtimeEventPipeline);

export function startRuntimeCapture() {
  runtimeEventPipeline.install();
  const early = takeEarlyCapture();

  if (early) {
    if (early.initial)
      runtimeStateProjection.captureStartupState(early.initial);
    margonemRuntimeBridge.replayEarly(early);
  }

  margonemRuntimeBridge.setGameInitCallback(() =>
    runtimeStateProjection.captureStartupState(),
  );
  margonemRuntimeBridge.install("startup");
}

export function stopRuntimeCapture() {
  runtimeEventPipeline.cleanup();
  runtimeStateProjection.discardStartupState();
  margonemRuntimeBridge.cleanup();
}
