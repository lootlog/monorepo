import { createDiagnosticsReport } from "@/lib/diagnostics-report";
import { RuntimeEventPipeline } from "./runtime-event-pipeline";
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MargonemRuntimeBridge,
  margonemRuntimeBridge,
  type RuntimeFunction,
} from "./margonem-runtime-bridge";
import { SiRuntimeAdapter } from "./runtime-adapter";
import type {
  RuntimePacketHandler,
  RuntimeEventHandler,
  RuntimeIntentHandler,
  RuntimeObserverFailure,
} from "./runtime.types";

describe("MargonemRuntimeBridge", () => {
  const runtimeWindow: Window & { successData?: RuntimeFunction } = window;
  const originalSuccessData = runtimeWindow.successData;
  const originalRequest = testRuntimeWindow._g;
  const originalEngine = testRuntimeWindow.Engine;

  afterEach(() => {
    runtimeWindow.successData = originalSuccessData;
    testRuntimeWindow._g = originalRequest;
    testRuntimeWindow.Engine = originalEngine;
  });

  it("recovers a replaced communication object and ignores stale callbacks", ({
    onTestFinished,
  }) => {
    vi.useFakeTimers();
    const bridge = new MargonemRuntimeBridge({ interface: "ni" });
    onTestFinished(() => {
      bridge.cleanup();
      vi.useRealTimers();
    });
    const native = vi.fn<RuntimeFunction>();
    const initial = { parseJSON: native };
    testRuntimeWindow.Engine = { communication: initial };
    const applied = vi.fn<RuntimePacketHandler>();
    const commands = vi.fn();
    bridge.subscribeApplied(applied);
    bridge.subscribeCommand(commands);
    bridge.install();
    const stale = initial.parseJSON;
    initial.parseJSON({ h: {} });

    testRuntimeWindow.Engine.communication = undefined;
    window.dispatchEvent(new Event("focus"));
    expect(bridge.getHealth().status).toBe("detached");

    const current = {
      parseJSON: vi.fn<RuntimeFunction>(() => "ok"),
      send: vi.fn<RuntimeFunction>(),
    };

    testRuntimeWindow.Engine.communication = current;
    window.dispatchEvent(new Event("pageshow"));
    expect(vi.getTimerCount()).toBe(0);
    stale({ h: {} });
    current.send("talk&id=501");
    expect(current.parseJSON({ h: {} })).toBe("ok");
    expect(commands).toHaveBeenCalledExactlyOnceWith("talk&id=501");
    expect(native).toHaveBeenCalledTimes(2);
    expect(applied).toHaveBeenCalledTimes(2);
    expect(applied.mock.calls[1]?.[0].ingress.intent?.npcId).toBe(501);
    expect(bridge.getHealth()).toMatchObject({
      status: "ready",
      sequence: 2,
      reattachments: 1,
      lastDetachedAt: expect.any(Number),
      lastReattachedAt: expect.any(Number),
    });
  });

  it("recovers before the next request but yields to a guard that keeps replacing the receiver", ({
    onTestFinished,
  }) => {
    const bridge = new MargonemRuntimeBridge({ interface: "ni" });
    onTestFinished(() => bridge.cleanup());
    const native = vi.fn<RuntimeFunction>();
    const communication = { parseJSON: native };
    const engine = { communication, ev: 0 };
    testRuntimeWindow.Engine = engine;
    const send = vi.fn<RuntimeFunction>();
    testRuntimeWindow._g = send;
    bridge.install();
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);

    const replace = () => {
      const addon = vi.fn<RuntimeFunction>((packet) => {
        engine.ev++;

        return native(packet);
      });

      communication.parseJSON = addon;

      return addon;
    };

    replace();
    communication.parseJSON({ h: {} });
    testRuntimeWindow._g("fight&a=attack&id=50");
    communication.parseJSON({ f: { init: "1" } });
    expect(applied).toHaveBeenCalledOnce();

    for (let index = 0; index < 10; index++) {
      const guard = replace();
      communication.parseJSON({ h: {} });
      window.dispatchEvent(new Event("focus"));
      testRuntimeWindow._g("_");
      expect(communication.parseJSON).toBe(guard);
    }

    expect(bridge.getHealth()).toMatchObject({
      status: "detached",
      reason: "repeated-inbound-replacement",
      reattachments: 1,
    });
    expect(native).toHaveBeenCalledTimes(12);
    expect(send).toHaveBeenCalledTimes(11);
    expect(applied).toHaveBeenCalledOnce();
  });

  it("preserves forwarding addon calls and releases its captured hook on teardown", ({
    onTestFinished,
  }) => {
    vi.useFakeTimers();
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    onTestFinished(() => {
      bridge.cleanup();
      vi.useRealTimers();
    });
    const original = vi.fn<RuntimeFunction>(() => "native");
    const game = { ev: 1 };
    vi.stubGlobal("g", game);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    runtimeWindow.successData = original;
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);
    bridge.install();
    const inner = runtimeWindow.successData;
    const addon = vi.fn<RuntimeFunction>((packet) => inner(packet));
    runtimeWindow.successData = addon;
    expect(runtimeWindow.successData("{}")).toBe("native");
    vi.advanceTimersByTime(1_000);
    expect(runtimeWindow.successData).toBe(addon);
    expect(runtimeWindow.successData("{}")).toBe("native");
    expect(addon).toHaveBeenCalledTimes(2);
    expect(applied).toHaveBeenCalledTimes(2);
    const saved = runtimeWindow.successData;
    const replacement = vi.fn<RuntimeFunction>(() => "replacement");
    runtimeWindow.successData = replacement;
    saved("{}");
    const observed = applied.mock.calls.length;
    game.ev++;
    window.dispatchEvent(new Event("focus"));
    expect(runtimeWindow.successData("{}")).toBe("replacement");
    expect(applied).toHaveBeenCalledTimes(observed + 1);
    bridge.cleanup();
    expect(runtimeWindow.successData).toBe(replacement);
    bridge.install();
    addon("{}");
    runtimeWindow.successData("{}");
    expect(original).toHaveBeenCalledTimes(4);
    expect(bridge.getHealth().sequence).toBe(1);
  });

  it("keeps a slow session check from exhausting the game connection retries", async ({
    onTestFinished,
  }) => {
    vi.useFakeTimers();
    runtimeWindow.successData = undefined;
    const failure = vi.fn<() => void>();

    const bridge = new MargonemRuntimeBridge({
      interface: "si",
      onFatalPipelineError: failure,
    });

    onTestFinished(() => {
      bridge.cleanup();
      vi.useRealTimers();
    });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);
    bridge.install("startup");
    await vi.runAllTimersAsync();
    expect(failure).not.toHaveBeenCalled();

    bridge.install();
    const parser = vi.fn<RuntimeFunction>();
    runtimeWindow.successData = parser;
    await vi.advanceTimersToNextTimerAsync();
    runtimeWindow.successData({ h: {} });
    expect(parser).toHaveBeenCalledOnce();
    expect(applied).toHaveBeenCalledOnce();
    expect(failure).not.toHaveBeenCalled();
  });

  it("replaces the torn-down overlay with a reload notice when Margonem's packet handler never appears", async () => {
    vi.useFakeTimers();

    const hostWindow: Window & {
      __lootlogGameClientRuntime?: { dispose: () => void };
    } = window;

    const dispose = vi.fn<() => void>(() => margonemRuntimeBridge.cleanup());
    const writeText = vi.fn<Clipboard["writeText"]>().mockResolvedValue();
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    hostWindow.__lootlogGameClientRuntime = { dispose };
    runtimeWindow.successData = undefined;
    testRuntimeWindow.Engine = undefined;

    try {
      margonemRuntimeBridge.install();
      await vi.advanceTimersByTimeAsync(5_000);

      expect(dispose).toHaveBeenCalledOnce();
      const notice = screen.getByRole("alert");
      expect(
        within(notice).getByText("Lootlog nie może połączyć się z grą"),
      ).toBeInTheDocument();
      expect(
        within(notice).getByRole("button", { name: "Przeładuj stronę" }),
      ).toBeInTheDocument();

      fireEvent.click(
        within(notice).getByRole("button", {
          name: "Kopiuj informacje diagnostyczne",
        }),
      );
      await vi.waitFor(() => expect(writeText).toHaveBeenCalledOnce());
      expect(writeText.mock.calls[0]?.[0]).toContain(
        "reason=fatal:missing-inbound-seam",
      );
    } finally {
      margonemRuntimeBridge.cleanup();
      delete hostWindow.__lootlogGameClientRuntime;
      document.getElementById("lootlog-runtime-notice")?.remove();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("observes an event only after Margonem returns without changing the call", () => {
    const order: string[] = [];
    const event = Object.freeze({ h: { stasis: 1 } });
    const callback = vi.fn<() => void>();
    const receiver = { runtime: true };

    const original = vi.fn<RuntimeFunction>(function (...args) {
      order.push("margonem");
      expect(this).toBe(receiver);
      expect(args).toEqual([event, callback]);

      return "unchanged-result";
    });

    runtimeWindow.successData = original;
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    bridge.subscribeApplied(() => order.push("applied"));

    expect(bridge.install()).toBe(true);
    expect(bridge.getHealth()).toEqual(
      expect.objectContaining({ seam: "si:successData", status: "ready" }),
    );
    const result = runtimeWindow.successData?.call(receiver, event, callback);

    expect(result).toBe("unchanged-result");
    expect(order).toEqual(["margonem", "applied"]);
    expect(original).toHaveBeenCalledWith(event, callback);
    bridge.cleanup();
  });

  it("calls a foreign function without invoking its own apply property", () => {
    const original = () => "native-result";
    Object.defineProperty(original, "apply", {
      value: () => {
        throw new Error("The foreign apply property must not be invoked");
      },
    });
    runtimeWindow.successData = original;
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    bridge.install();

    expect(runtimeWindow.successData?.({ h: { stasis: 1 } })).toBe(
      "native-result",
    );
    bridge.cleanup();
  });

  it("runs the one-time initialization callback before the first Margonem event", () => {
    const order: string[] = [];
    runtimeWindow.successData = vi.fn<() => void>(() => {
      order.push("margonem");
    });
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    bridge.setGameInitCallback(() => {
      order.push("bootstrap");

      return true;
    });
    bridge.subscribeApplied(() => order.push("applied"));
    bridge.install();

    runtimeWindow.successData?.({ h: {} });
    runtimeWindow.successData?.({ h: {} });

    expect(order).toEqual([
      "bootstrap",
      "margonem",
      "applied",
      "margonem",
      "applied",
    ]);
    bridge.cleanup();
  });

  it("isolates malformed addon fields while keeping valid packet facts and native calls", () => {
    const original = vi.fn<RuntimeFunction>();
    runtimeWindow.successData = original;
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const applied = vi.fn<RuntimeEventHandler>();

    const pipeline = new RuntimeEventPipeline({
      bridge,
      projection: { apply: vi.fn(), captureIngress: (envelope) => envelope },
    });

    pipeline.install();
    pipeline.subscribeProjected(applied);
    pipeline.setReady();
    bridge.install();

    const readName = vi.fn(() => 12);

    const packet = {
      town: {
        get name() {
          return readName();
        },
      },
      npcs_del: [null],
      npcs: [{ id: 5 }, { nick: "private-name" }],
      unknownAddonKey: "private-value",
      h: { stasis: 1 },
      f: { m: [42] },
    };

    runtimeWindow.successData?.(packet);
    expect(readName).not.toHaveBeenCalled();
    runtimeWindow.successData?.(JSON.stringify(packet));
    runtimeWindow.successData?.("[]");
    runtimeWindow.successData?.("false");
    expect(original).toHaveBeenCalledTimes(4);
    expect(applied).not.toHaveBeenCalled();
    pipeline.flush();
    expect(applied).toHaveBeenCalledTimes(2);

    for (const [envelope] of applied.mock.calls) {
      expect(envelope.facts.map(({ kind }) => kind)).toEqual([
        "npc-upsert",
        "afk",
      ]);
      expect(envelope.raw).toEqual({ h: packet.h, npcs: [{ id: 5 }] });
    }

    const report = () =>
      createDiagnosticsReport({ bridgeHealth: bridge.getHealth() });

    const diagnostics = report();
    expect(diagnostics).toMatch(/rejected sections: .*npcs_del=2/);
    expect(diagnostics).toContain("adjusted sections: npcs=2");
    expect(diagnostics).not.toMatch(
      /private-name|private-value|unknownAddonKey/,
    );
    pipeline.cleanup();
    bridge.cleanup();
    expect(report()).not.toContain("npcs_del=2");
  });

  it("delivers distinct applied packets that share an event id", () => {
    const firstEvent = Object.freeze({
      ev: 1_785_091_976.123,
      f: { m: ["turn-1"] },
    });

    const secondEvent = Object.freeze({
      ev: 1_785_091_976.123,
      f: { m: ["turn-2"] },
    });

    const original = vi.fn<() => string>(() => "margonem-result");
    runtimeWindow.successData = original;
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);

    bridge.install();
    runtimeWindow.successData?.(firstEvent);
    runtimeWindow.successData?.(secondEvent);

    expect(applied).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ raw: firstEvent }),
    );
    expect(applied).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ raw: secondEvent }),
    );
    expect(original).toHaveBeenCalledTimes(2);
    expect(applied).toHaveBeenCalledTimes(2);
    bridge.cleanup();
  });

  it("keeps distinct event ids and events without ids", () => {
    runtimeWindow.successData = vi.fn<RuntimeFunction>();
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);

    bridge.install();
    runtimeWindow.successData?.({ ev: 1, f: { m: ["first"] } });
    runtimeWindow.successData?.({ ev: 2, f: { m: ["second"] } });
    runtimeWindow.successData?.({ f: { m: ["without-id"] } });
    runtimeWindow.successData?.({ f: { m: ["without-id"] } });

    expect(applied).toHaveBeenCalledTimes(4);
    bridge.cleanup();
  });

  it("does not expose applied observer failures to Margonem callers", () => {
    const event = Object.freeze({ h: { stasis: 1 } });
    const observerFailure = new Error("observer failed");
    const original = vi.fn<() => string>(() => "margonem-result");
    runtimeWindow.successData = original;
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const laterObserver = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(() => {
      throw observerFailure;
    });
    bridge.subscribeApplied(laterObserver);

    bridge.install();
    expect(() => runtimeWindow.successData?.(event)).not.toThrow();
    expect(runtimeWindow.successData?.(event)).toBe("margonem-result");
    expect(laterObserver).toHaveBeenCalledTimes(2);
    bridge.cleanup();
  });

  it("reports observer failures without allowing reporter failures to escape", () => {
    const event = Object.freeze({ h: { stasis: 1 } });
    const observerFailure = new Error("observer failed");

    const onObserverError = vi.fn<() => never>(() => {
      throw new Error("reporter failed");
    });

    runtimeWindow.successData = vi.fn<() => string>(() => "margonem-result");

    const bridge = new MargonemRuntimeBridge({
      interface: "si",
      onObserverError,
    });

    bridge.subscribeApplied(() => {
      throw observerFailure;
    });

    bridge.install();
    expect(runtimeWindow.successData?.(event)).toBe("margonem-result");
    expect(onObserverError).toHaveBeenCalledWith({
      error: observerFailure,
      phase: "applied",
      sequence: 1,
    });
    bridge.cleanup();
  });

  it("calls Margonem unchanged when creating an applied envelope fails", () => {
    const envelopeFailure = new Error("event access failed");

    const event = new Proxy(
      {},
      {
        get() {
          throw envelopeFailure;
        },
      },
    );

    const callback = vi.fn<() => void>();
    const receiver = { runtime: true };

    const original = vi.fn<RuntimeFunction>(function (...args) {
      expect(this).toBe(receiver);
      expect(args[0]).toBe(event);
      expect(args[1]).toBe(callback);

      return "margonem-result";
    });

    const onObserverError = vi.fn<(failure: RuntimeObserverFailure) => void>();
    runtimeWindow.successData = original;

    const bridge = new MargonemRuntimeBridge({
      interface: "si",
      onObserverError,
    });

    bridge.install();
    const result = runtimeWindow.successData?.call(receiver, event, callback);

    expect(result).toBe("margonem-result");
    expect(onObserverError).toHaveBeenCalledWith({
      error: envelopeFailure,
      phase: "applied",
      sequence: 1,
    });
    bridge.cleanup();
  });

  it("publishes a talk intent without modifying any outgoing request value", () => {
    runtimeWindow.successData = vi.fn<RuntimeFunction>();
    const payload = Object.freeze({ answer: "yes" });
    const callback = vi.fn<() => void>();
    const receiver = { request: true };

    const original = vi.fn<RuntimeFunction>(function (...args) {
      expect(this).toBe(receiver);
      expect(args[0]).toBe("talk&id=501&c=2");
      expect(args[1]).toBe(callback);
      expect(args[2]).toBe(payload);

      return payload;
    });

    testRuntimeWindow._g = original;
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const intents = vi.fn<RuntimeIntentHandler>();
    bridge.subscribeIntent(intents);

    bridge.install();

    const result = testRuntimeWindow._g.call(
      receiver,
      "talk&id=501&c=2",
      callback,
      payload,
    );

    expect(result).toBe(payload);
    expect(intents).toHaveBeenCalledOnce();
    expect(intents).toHaveBeenCalledWith({
      npc: null,
      npcId: 501,
      type: "talk",
    });
    bridge.cleanup();
  });

  it("does not expose intent observer failures to outgoing Margonem requests", () => {
    runtimeWindow.successData = vi.fn<RuntimeFunction>();
    const callback = vi.fn<() => void>();
    const payload = Object.freeze({ answer: "yes" });
    const receiver = { request: true };

    const original = vi.fn<RuntimeFunction>(function (...args) {
      expect(this).toBe(receiver);
      expect(args).toEqual(["talk&id=501", callback, payload]);

      return payload;
    });

    testRuntimeWindow._g = original;
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const laterObserver = vi.fn<RuntimeIntentHandler>();
    bridge.subscribeIntent(() => {
      throw new Error("intent observer failed");
    });
    bridge.subscribeIntent(laterObserver);

    bridge.install();

    const result = testRuntimeWindow._g.call(
      receiver,
      "talk&id=501",
      callback,
      payload,
    );

    expect(result).toBe(payload);
    expect(laterObserver).toHaveBeenCalledOnce();
    bridge.cleanup();
  });

  it("reports a loot accept command to command observers without touching the request, even when one throws", () => {
    runtimeWindow.successData = vi.fn<RuntimeFunction>();
    const callback = vi.fn<() => void>();
    const receiver = { request: true };
    const command = "loot&want=1200653658&not=&must=1200653660&final=1";

    const original = vi.fn<RuntimeFunction>(function (...args) {
      expect(this).toBe(receiver);
      expect(args).toEqual([command, callback]);

      return "sent";
    });

    testRuntimeWindow._g = original;
    const bridge = new MargonemRuntimeBridge({ interface: "ni" });
    const laterObserver = vi.fn<(command: string) => void>();
    bridge.subscribeCommand(() => {
      throw new Error("command observer failed");
    });
    bridge.subscribeCommand(laterObserver);

    bridge.install();

    const result = testRuntimeWindow._g.call(receiver, command, callback);

    expect(result).toBe("sent");
    expect(original).toHaveBeenCalledOnce();
    expect(laterObserver).toHaveBeenCalledWith(command);
    bridge.cleanup();
  });

  it("consumes a talk intent after applied observers finish with failures", () => {
    runtimeWindow.successData = vi.fn<RuntimeFunction>();
    testRuntimeWindow._g = vi.fn<RuntimeFunction>();
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);
    bridge.subscribeApplied(() => {
      throw new Error("applied observer failed");
    });

    bridge.install();
    testRuntimeWindow._g("talk&id=501");
    runtimeWindow.successData?.({ h: {} });
    runtimeWindow.successData?.({ h: {} });

    expect(applied.mock.calls[0]?.[0].ingress.intent).toEqual({
      npc: null,
      npcId: 501,
      type: "talk",
    });
    expect(applied.mock.calls[1]?.[0].ingress.intent).toBeNull();
    bridge.cleanup();
  });

  it("preserves a new talk intent observed while applied handlers run", () => {
    runtimeWindow.successData = vi.fn<RuntimeFunction>();
    testRuntimeWindow._g = vi.fn<RuntimeFunction>();
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied((envelope) => {
      applied(envelope);

      if (envelope.sequence === 1) testRuntimeWindow._g?.("talk&id=502");
    });

    bridge.install();
    testRuntimeWindow._g("talk&id=501");
    runtimeWindow.successData?.({ h: {} });
    runtimeWindow.successData?.({ h: {} });

    expect(applied.mock.calls[0]?.[0].ingress.intent?.npcId).toBe(501);
    expect(applied.mock.calls[1]?.[0].ingress.intent?.npcId).toBe(502);
    bridge.cleanup();
  });

  it("consumes a talk intent after a successful packet that cannot be observed", () => {
    runtimeWindow.successData = vi.fn<() => string>(() => "margonem-result");
    testRuntimeWindow._g = vi.fn<RuntimeFunction>();
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);

    bridge.install();
    testRuntimeWindow._g("talk&id=501");
    runtimeWindow.successData?.("not-json");
    runtimeWindow.successData?.({ h: {} });

    expect(applied).toHaveBeenCalledOnce();
    expect(applied.mock.calls[0]?.[0].ingress.intent).toBeNull();
    bridge.cleanup();
  });

  it("consumes a talk intent when Margonem throws on its packet", () => {
    const failure = new Error("game failed");
    let fail = true;

    runtimeWindow.successData = vi.fn<RuntimeFunction>(() => {
      if (fail) throw failure;
    });
    testRuntimeWindow._g = vi.fn<RuntimeFunction>();
    const bridge = new MargonemRuntimeBridge({ interface: "si" });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);

    bridge.install();
    testRuntimeWindow._g("talk&id=501");
    expect(() => runtimeWindow.successData?.({ h: {} })).toThrow(failure);
    fail = false;
    runtimeWindow.successData?.({ h: {} });

    expect(applied).toHaveBeenCalledOnce();
    expect(applied.mock.calls[0]?.[0].ingress.intent).toBeNull();
    bridge.cleanup();
  });

  it("uses NI parseJSON and does not emit applied when Margonem throws", () => {
    const failure = new Error("game failed");

    const parseJSON = vi.fn<RuntimeFunction>(() => {
      throw failure;
    });

    const successData = vi.fn<RuntimeFunction>();
    const communication = { parseJSON, successData };
    testRuntimeWindow.Engine = { communication };
    const bridge = new MargonemRuntimeBridge({ interface: "ni" });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);
    bridge.install();

    const installedParseJson = communication.parseJSON;
    expect(() => installedParseJson({ h: {} })).toThrow(failure);
    expect(applied).not.toHaveBeenCalled();
    expect(successData).not.toHaveBeenCalled();
    bridge.cleanup();
  });

  it("preserves NI parseJSON arguments, receiver, and return value", () => {
    const event = Object.freeze({ h: { x: 4, y: 5 } });
    const callback = vi.fn<() => void>();
    const receiver = { communication: true };
    const result = Object.freeze({ ok: true });

    const parseJSON = vi.fn<RuntimeFunction>(function (...args) {
      expect(this).toBe(receiver);
      expect(args).toEqual([event, callback]);

      return result;
    });

    const communication = { parseJSON };
    testRuntimeWindow.Engine = { communication };
    const bridge = new MargonemRuntimeBridge({ interface: "ni" });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);
    bridge.install();

    const installedParseJson = communication.parseJSON;
    expect(installedParseJson.call(receiver, event, callback)).toBe(result);
    expect(applied).toHaveBeenCalledWith(
      expect.objectContaining({ raw: event }),
    );
    bridge.cleanup();
  });

  it("deduplicates the NI send fallback and preserves foreign replacements during cleanup", () => {
    const send = vi.fn<(value: string) => string>((value) => value);
    testRuntimeWindow.Engine = {
      communication: { parseJSON: vi.fn<RuntimeFunction>(), send },
    };
    testRuntimeWindow._g = vi.fn<(value: string) => string>((value) => value);
    const bridge = new MargonemRuntimeBridge({ interface: "ni" });
    const intents = vi.fn<RuntimeIntentHandler>();
    bridge.subscribeIntent(intents);
    bridge.install();

    testRuntimeWindow._g("talk&id=501");
    send("talk&id=501");
    expect(intents).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith("talk&id=501");

    const foreignOutgoing = vi.fn<RuntimeFunction>();
    testRuntimeWindow._g = foreignOutgoing;
    bridge.cleanup();
    expect(testRuntimeWindow._g).toBe(foreignOutgoing);
  });

  it("never reads Margonem domain state while receiving an event", () => {
    const adapter = new SiRuntimeAdapter();
    vi.spyOn(adapter, "getGameSnapshot");
    vi.spyOn(adapter, "getNpc");
    runtimeWindow.successData = vi.fn<RuntimeFunction>();
    const bridge = new MargonemRuntimeBridge({ adapter, interface: "si" });
    const applied = vi.fn<RuntimePacketHandler>();
    bridge.subscribeApplied(applied);
    bridge.install();

    runtimeWindow.successData?.({
      f: { w: { "11": {}, "-90": {} } },
      npcs: Array.from({ length: 120 }, (_, id) => ({ id })),
      npcs_del: [{ id: 7 }],
    });

    expect(adapter.getGameSnapshot).not.toHaveBeenCalled();
    expect(adapter.getNpc).not.toHaveBeenCalled();
    expect(applied.mock.calls[0]?.[0].ingress).toEqual({
      game: null,
      intent: null,
      npcsById: {},
      othersById: {},
    });
    bridge.cleanup();
  });
});

import { testRuntimeWindow } from "@/test/test-runtime-window";
