import type { GameEvent } from "@lootlog/margonem/game-events";
import {
  runtimeEventPipeline,
  type RuntimeEventPipeline,
} from "@/lib/margonem-runtime/runtime-event-pipeline";
import { BattleEventProcessor } from "@/processors/battle-event-processor";
import { LootEventProcessor } from "@/processors/loot-event-processor";
import { ChatEventProcessor } from "@/processors/chat-event-processor";
import { DialogProcessor } from "@/processors/dialog-processor";
import { npcsDetectionProcessor } from "@/processors/npcs-detection-processor";
import { NpcsDeleteProcessor } from "@/processors/npcs-delete-processor";
import { HeroTrackerTimerProcessor } from "@/processors/hero-tracker-timer-processor";
import { HeroDetectorProcessor } from "@/processors/hero-detector-processor";
import { WorldMapProcessor } from "@/processors/world-map-processor";
import { MapChangeProcessor } from "@/processors/map-change-processor";
import { AfkProcessor } from "@/processors/afk-processor";
import type { GameEventObserver } from "@/processors/game-event-observer";
import { parseRuntimeFacts } from "@/lib/margonem-runtime/runtime-event-parser";
import type {
  RuntimeEventEnvelope,
  RuntimeFact,
} from "@/lib/margonem-runtime/runtime.types";

function runSafe(name: string, handler: () => void | Promise<void>): void {
  try {
    const result = handler();

    if (result instanceof Promise) {
      result.catch((error) => {
        console.warn(
          `[EventDispatcher] Failed to process ${name} handler:`,
          error,
        );
      });
    }
  } catch (error) {
    console.warn(`[EventDispatcher] Failed to process ${name} handler:`, error);
  }
}

export class EventDispatcher {
  private battle = new BattleEventProcessor();
  private loot = new LootEventProcessor();
  private chat = new ChatEventProcessor();
  private dialog = new DialogProcessor();
  private npcsDetection = npcsDetectionProcessor;
  private npcsDelete = new NpcsDeleteProcessor();
  private heroTrackerTimers = new HeroTrackerTimerProcessor();
  private heroDetector = new HeroDetectorProcessor();
  private readonly worldMap = new WorldMapProcessor();
  private readonly mapChange: MapChangeProcessor;
  private afk = new AfkProcessor();
  private releaseProcessor: (() => boolean) | null = null;
  private readonly observers: readonly GameEventObserver[];
  private readonly pipeline: Pick<RuntimeEventPipeline, "setProcessor">;

  constructor({
    observers = [],
    pipeline = runtimeEventPipeline,
  }: {
    observers?: readonly GameEventObserver[];
    pipeline?: Pick<RuntimeEventPipeline, "setProcessor">;
  } = {}) {
    this.observers = observers;
    this.pipeline = pipeline;
    this.mapChange = new MapChangeProcessor(observers);
  }

  handleEvent = (event: GameEvent): void => {
    for (const fact of parseRuntimeFacts(event)) this.handleFact(fact);
  };

  handleEnvelope = (envelope: RuntimeEventEnvelope): void => {
    for (const fact of envelope.facts)
      this.handleFact(fact, envelope.ingress, envelope.observedAt);
  };

  private handleFact(
    fact: RuntimeFact,
    ingress?: RuntimeEventEnvelope["ingress"],
    observedAt?: number,
  ): void {
    const event = fact.event;

    if (fact.kind === "reload") {
      this.worldMap.reset();

      for (const observer of this.observers) {
        if (observer.reload) runSafe("reload", observer.reload);
      }
    }

    if (fact.kind === "chat") {
      runSafe("chat", () => this.chat.handle(event));
      runSafe("hero-detector", () => this.heroDetector.handle(event));
    }

    if (fact.kind === "dialog") {
      runSafe("dialog", () => this.dialog.handle(event, ingress));
    }

    if (fact.kind === "battle") {
      runSafe("battle", () => this.battle.handle(event, ingress, observedAt));
    }

    if (fact.kind === "map") {
      runSafe("map-change", () => this.mapChange.handle(event));
      runSafe("world-map", () => this.worldMap.handle(event));
    }

    if (fact.kind === "npc-upsert") {
      runSafe("npc-detection", () => this.npcsDetection.handle(event));
      runSafe("hero-tracker-timers", () =>
        this.heroTrackerTimers.handle(event, ingress),
      );
    }

    if (fact.kind === "loot") {
      if (event.loot?.source === "fight") {
        runSafe("loot-from-battle", () =>
          this.loot.handleLootFromBattle(event, ingress, observedAt),
        );
      } else if (event.loot?.source === "dialog") {
        runSafe("dialog-loot", () =>
          this.loot.handleDialogLoot(event, ingress),
        );
      }
    }

    if (fact.kind === "npc-delete") {
      runSafe("npcs-delete", () => this.npcsDelete.handle(event, ingress));
    }

    const other = fact.kind === "other" ? event.other : undefined;

    if (other) {
      for (const observer of this.observers) {
        if (observer.other) runSafe("other", () => observer.other?.(other));
      }
    }

    if (fact.kind === "afk") {
      runSafe("afk", () => this.afk.handle(event));
    }
  }

  handleInitialEvents(): void {
    this.mapChange.bootstrap();
    this.npcsDetection.bootstrapProjection();
  }

  register(): void {
    this.releaseProcessor?.();
    this.releaseProcessor = this.pipeline.setProcessor(this.handleEnvelope);
  }

  cleanup(): void {
    const releasedActiveProcessor = this.releaseProcessor?.() ?? false;
    this.releaseProcessor = null;
    this.worldMap.reset();

    if (releasedActiveProcessor) {
      this.npcsDetection.cleanup();
    }
  }
}
