import {
  syncRuntimeHook,
  inboundTarget,
  outgoingTarget,
  type RuntimeHook,
  type RuntimeListener,
} from "./adapters/communication-runtime-adapter";
import type { EarlyBatch } from "./early-capture";
import { isGamePacket } from "./decode-game-event";
import { isString } from "es-toolkit";
import { createDiagnosticsReport } from "@/lib/diagnostics-report";
import {
  showRuntimeFailureNotice,
  type RuntimeFailureKind,
} from "@/lib/runtime-failure-notice";
import { countRuntimeFacts } from "./runtime-event-parser";
import {
  createRuntimeAdapter,
  type MargonemRuntimeAdapter,
} from "./runtime-adapter";
import type {
  RuntimePacketEnvelope,
  RuntimeCommandHandler,
  RuntimePacketHandler,
  RuntimeIntent,
  RuntimeIntentHandler,
  RuntimeInterface,
  RuntimeObserverFailure,
} from "./runtime.types";

type CapturePhase = "startup" | "active";

export type RuntimeFunction = (this: unknown, ...args: unknown[]) => unknown;

type BridgeOptions = {
  adapter?: MargonemRuntimeAdapter;
  interface?: RuntimeInterface;
  onFatalPipelineError?: () => void;
  onObserverError?: (failure: RuntimeObserverFailure) => void;
};

type CaptureHistory = {
  attachedAt: number | null;
  lastPacketAt: number | null;
  lastDetachedAt: number | null;
  lastReattachedAt: number | null;
  reattachments: number;
  earlyPackets: number;
  earlyDropped: number;
};

export type RuntimeBridgeHealth = Readonly<
  CaptureHistory & {
    adapter: RuntimeInterface | "unknown";
    observerFailures: number;
    reason: string | null;
    seam: string | null;
    sequence: number;
    status: "installing" | "ready" | "unconfirmed" | "detached" | "fatal";
  }
>;

const emptyHistory = (): CaptureHistory => ({
  attachedAt: null,
  lastDetachedAt: null,
  lastReattachedAt: null,
  lastPacketAt: null,
  reattachments: 0,
  earlyPackets: 0,
  earlyDropped: 0,
});

const INSTALL_RETRY_DELAY_MS = 100;

const MAX_INSTALL_RETRIES = 20;

const EMPTY_INGRESS = Object.freeze({
  game: null,
  intent: null,
  npcsById: Object.freeze({}),
  othersById: Object.freeze({}),
});

export class MargonemRuntimeBridge {
  private readonly appliedHandlers = new Set<RuntimePacketHandler>();
  private readonly intentHandlers = new Set<RuntimeIntentHandler>();
  private readonly commandHandlers = new Set<RuntimeCommandHandler>();
  private readonly adapter?: MargonemRuntimeAdapter;
  private resolvedAdapter: MargonemRuntimeAdapter | null = null;
  private readonly onFatalPipelineError?: () => void;
  private readonly onObserverError?: (failure: RuntimeObserverFailure) => void;
  private readonly runtimeInterface?: RuntimeInterface;
  private runtimeOwnsHooks = false;
  private inbound: RuntimeHook | null = null;
  private readonly outgoing = new Map<string, RuntimeHook>();
  private history = emptyHistory();
  private recovering = false;
  private sequence = 0;
  private observerFailures = 0;
  private installRetryCount = 0;
  private installRetryTimeout: ReturnType<typeof setTimeout> | null = null;
  private failureReason: string | null = null;
  private inboundSeam: string | null = null;
  private attachedInterface?: RuntimeInterface;
  private activeIntent: RuntimeIntent | null = null;
  private gameInitCallback: (() => boolean) | null = null;
  private gameInitCallbackExecuted = false;

  constructor(options: BridgeOptions = {}) {
    this.adapter = options.adapter;
    this.onFatalPipelineError = options.onFatalPipelineError;
    this.onObserverError = options.onObserverError;
    this.runtimeInterface = options.interface;
  }

  install(phase: CapturePhase = "active"): boolean {
    if (phase === "startup") this.runtimeOwnsHooks = true;
    this.clearInstallRetry();

    return this.tryInstall(phase);
  }

  private tryInstall(phase: CapturePhase): boolean {
    this.syncOutgoing();
    this.syncInbound();

    if (!this.inbound) {
      this.scheduleInstallRetry(phase);

      return false;
    }

    this.clearInstallRetry();
    window.addEventListener("pageshow", this.onResume);
    window.addEventListener("focus", this.onResume);
    document.addEventListener("visibilitychange", this.onResume);

    return true;
  }

  private readonly onResume = () => {
    this.tryInstall("startup");
  };

  private readonly receiver: RuntimeListener = {
    before: () => {
      this.initializeGameSafely();

      return this.activeIntent;
    },
    failed: () => {
      this.activeIntent = null;
    },
    applied: (payload, intent) => {
      this.initializeGameSafely();
      const envelope = this.createEnvelopeSafely(payload, intent);
      this.activeIntent = null;

      if (envelope) this.emitApplied(envelope);
    },
  };

  private syncInbound(): void {
    const target = inboundTarget(this.runtimeInterface);
    const previous = this.inbound;
    this.inbound = syncRuntimeHook(previous, target, this.receiver);

    const blocked =
      previous === this.inbound &&
      previous?.repaired &&
      previous.status(target) === "detached";

    if (previous === this.inbound && this.inboundSeam && !blocked) return;

    if (previous && (previous !== this.inbound || blocked)) {
      if (!this.recovering) this.history.lastDetachedAt = Date.now();
      this.recovering = true;
      this.inboundSeam = null;
      this.activeIntent = null;
      this.resolvedAdapter = null;
    }

    if (!target || !this.inbound || blocked) {
      this.failureReason = blocked
        ? "repeated-inbound-replacement"
        : "missing-inbound-seam";

      return;
    }

    const runtimeInterface =
      this.runtimeInterface ?? (target.container === window ? "si" : "ni");

    this.attachedInterface = runtimeInterface;
    this.inboundSeam = `${runtimeInterface}:${target.property}`;
    this.failureReason = null;
    this.history.attachedAt ??= Date.now();

    if (this.recovering) {
      this.recovering = false;
      this.history.lastReattachedAt = Date.now();
      this.history.reattachments++;
    }
  }

  replayEarly(batch: EarlyBatch): void {
    if (batch.hook) {
      this.inbound = batch.hook;
      this.inbound.listen(this.receiver);
    }

    this.history.attachedAt = batch.attachedAt;
    this.history.earlyDropped = batch.dropped;

    for (const { payload, observedAt } of batch.packets) {
      const envelope = this.createEnvelopeSafely(payload, null, observedAt);

      if (!envelope) continue;
      this.history.earlyPackets++;
      this.emitApplied(envelope);
    }
  }

  setGameInitCallback(callback: () => boolean): void {
    this.gameInitCallback = callback;
    this.gameInitCallbackExecuted = false;
  }

  triggerManualEvent(event: unknown): boolean {
    if (!import.meta.env.DEV) return false;
    const envelope = this.createEnvelope(event, this.activeIntent);

    if (!envelope) return false;
    this.emitApplied(envelope);

    return true;
  }

  subscribeApplied(handler: RuntimePacketHandler): () => void {
    this.appliedHandlers.add(handler);

    return () => this.appliedHandlers.delete(handler);
  }

  subscribeCommand(handler: RuntimeCommandHandler): () => void {
    this.commandHandlers.add(handler);

    return () => this.commandHandlers.delete(handler);
  }

  subscribeIntent(handler: RuntimeIntentHandler): () => void {
    this.intentHandlers.add(handler);

    return () => this.intentHandlers.delete(handler);
  }

  getHealth(): RuntimeBridgeHealth {
    let status: RuntimeBridgeHealth["status"] = "installing";

    if (this.failureReason?.startsWith("fatal:")) status = "fatal";
    else if (this.inbound)
      status = this.inbound.status(inboundTarget(this.runtimeInterface));
    else if (this.history.attachedAt !== null) status = "detached";

    return Object.freeze({
      ...this.history,
      adapter: this.attachedInterface ?? this.runtimeInterface ?? "unknown",
      observerFailures: this.observerFailures,
      reason: this.failureReason,
      seam: this.inboundSeam,
      sequence: this.sequence,
      status,
    });
  }

  disconnect(): void {
    window.removeEventListener("pageshow", this.onResume);
    window.removeEventListener("focus", this.onResume);
    document.removeEventListener("visibilitychange", this.onResume);

    if (!this.runtimeOwnsHooks) {
      this.inbound?.detach();
      this.inbound = null;

      for (const hook of this.outgoing.values()) hook.detach();
      this.outgoing.clear();
    }

    this.appliedHandlers.clear();
    this.intentHandlers.clear();
    this.commandHandlers.clear();
    this.clearInstallRetry();
    this.activeIntent = null;
    this.gameInitCallback = null;
    this.gameInitCallbackExecuted = false;
    this.resolvedAdapter = null;
    this.failureReason = null;
    this.recovering = false;
    this.inboundSeam = null;
  }

  cleanup(): void {
    this.runtimeOwnsHooks = false;
    this.disconnect();
    this.attachedInterface = undefined;
    this.sequence = 0;
    this.observerFailures = 0;
    this.history = emptyHistory();
  }

  private readonly sender: RuntimeListener = {
    before: (command) => {
      this.syncInbound();
      this.observeIntent(command);
    },
  };

  private syncOutgoing(): void {
    for (const property of ["_g", "send", "send2"] as const) {
      const current = this.outgoing.get(property);

      const next = syncRuntimeHook(
        current,
        outgoingTarget(property),
        this.sender,
      );

      if (next === current) continue;

      if (next) this.outgoing.set(property, next);
      else this.outgoing.delete(property);
    }
  }

  private observeIntent(command: unknown): void {
    if (isString(command))
      for (const handler of this.commandHandlers) {
        try {
          handler(command);
        } catch (error) {
          this.reportObserverFailure({
            error,
            phase: "command",
            sequence: this.sequence,
          });
        }
      }

    const intent = this.parseIntent(command);

    if (!intent) return;
    const activeIntent = this.activeIntent;
    const improvesSnapshot = !activeIntent?.npc && Boolean(intent.npc);

    if (activeIntent?.npcId === intent.npcId && !improvesSnapshot) return;
    this.activeIntent = intent;

    for (const handler of this.intentHandlers) {
      try {
        handler(intent);
      } catch (error) {
        this.reportObserverFailure({
          error,
          phase: "intent",
          sequence: this.sequence,
        });
      }
    }
  }

  private parseIntent(command: unknown): RuntimeIntent | null {
    if (typeof command !== "string" || !command.startsWith("talk&"))
      return null;

    const npcId = Number(
      new URLSearchParams(command.slice("talk&".length)).get("id"),
    );

    if (!Number.isSafeInteger(npcId) || npcId <= 0) return null;
    let npc = null;

    try {
      npc = (this.adapter ?? this.getAdapter())?.getNpc(npcId) ?? null;
    } catch {
      npc = null;
    }

    return Object.freeze({ npc, npcId, type: "talk" });
  }

  private createEnvelope(
    payload: unknown,
    intent: RuntimeIntent | null,
    observedAt = Date.now(),
  ): RuntimePacketEnvelope | null {
    let packet: unknown = payload;

    if (typeof payload === "string") {
      try {
        packet = JSON.parse(payload);
      } catch {
        return null;
      }
    }

    if (!isGamePacket(packet)) return null;

    this.sequence += 1;
    this.history.lastPacketAt = observedAt;

    return Object.freeze({
      factCount: countRuntimeFacts(packet),
      ingress: intent
        ? Object.freeze({ ...EMPTY_INGRESS, intent })
        : EMPTY_INGRESS,
      observedAt,
      raw: packet,
      sequence: this.sequence,
    });
  }

  private createEnvelopeSafely(
    payload: unknown,
    intent: RuntimeIntent | null,
    observedAt = Date.now(),
  ): RuntimePacketEnvelope | null {
    try {
      return this.createEnvelope(payload, intent, observedAt);
    } catch (error) {
      this.reportObserverFailure({
        error,
        phase: "applied",
        sequence: this.sequence,
      });

      return null;
    }
  }

  private initializeGameSafely(): void {
    if (!this.gameInitCallback || this.gameInitCallbackExecuted) return;

    try {
      this.gameInitCallbackExecuted = this.gameInitCallback();
    } catch (error) {
      this.reportObserverFailure({
        error,
        phase: "initialization",
        sequence: this.sequence,
      });
    }
  }

  private scheduleInstallRetry(phase: CapturePhase): void {
    if (this.installRetryTimeout) return;

    if (this.installRetryCount >= MAX_INSTALL_RETRIES) {
      if (phase === "startup") return;
      this.failureReason = "fatal:missing-inbound-seam";
      this.onFatalPipelineError?.();

      return;
    }

    this.installRetryCount += 1;
    this.installRetryTimeout = setTimeout(() => {
      this.installRetryTimeout = null;
      this.tryInstall(phase);
    }, INSTALL_RETRY_DELAY_MS);
  }

  private clearInstallRetry(): void {
    if (this.installRetryTimeout) clearTimeout(this.installRetryTimeout);
    this.installRetryTimeout = null;
    this.installRetryCount = 0;
  }

  private getAdapter(): MargonemRuntimeAdapter | null {
    if (this.resolvedAdapter) return this.resolvedAdapter;

    try {
      this.resolvedAdapter = createRuntimeAdapter();

      return this.resolvedAdapter;
    } catch {
      return null;
    }
  }

  private emitApplied(envelope: RuntimePacketEnvelope): void {
    for (const handler of this.appliedHandlers) {
      try {
        handler(envelope);
      } catch (error) {
        this.reportObserverFailure({
          error,
          phase: "applied",
          sequence: envelope.sequence,
        });
      }
    }
  }

  private reportObserverFailure(failure: RuntimeObserverFailure): void {
    this.observerFailures += 1;

    try {
      this.onObserverError?.(failure);
    } catch {}
  }
}

export function scheduleRuntimeTeardown(
  kind: RuntimeFailureKind,
  failure: string,
): void {
  const runtimeWindow: Window & {
    __lootlogGameClientRuntime?: { dispose: () => void };
  } = window;

  const failedRuntime = runtimeWindow.__lootlogGameClientRuntime;

  if (!failedRuntime) return;

  queueMicrotask(() => {
    if (runtimeWindow.__lootlogGameClientRuntime !== failedRuntime) return;
    let diagnostics = "";

    try {
      diagnostics = createDiagnosticsReport({
        bridgeHealth: margonemRuntimeBridge.getHealth(),
        failure,
      });
    } catch {}

    try {
      failedRuntime.dispose();
    } finally {
      showRuntimeFailureNotice(kind, diagnostics);
    }
  });
}

export const margonemRuntimeBridge = new MargonemRuntimeBridge({
  onFatalPipelineError: () =>
    scheduleRuntimeTeardown(
      "gameConnection",
      "game bridge could not attach to Margonem's packet handler",
    ),
  onObserverError: ({ error, phase }) => {
    if (import.meta.env.DEV) {
      console.warn(`[MargonemRuntimeBridge] ${phase} observer failed:`, error);
    }
  },
});
