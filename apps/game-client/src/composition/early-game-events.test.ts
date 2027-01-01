import {
  startEarlyCapture,
  startUserscript,
} from "@/lib/margonem-runtime/early-capture";
import { margonemRuntimeBridge } from "@/lib/margonem-runtime/margonem-runtime-bridge";
import {
  runtimeEventPipeline,
  startRuntimeCapture,
  stopRuntimeCapture,
} from "@/lib/margonem-runtime/runtime-event-pipeline";
import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { GameEvent } from "@lootlog/margonem/game-events";
import { RealtimeClient } from "@lootlog/client/realtime";
import { createNativeRuntime } from "@/test/native-runtime";
import { RealtimeWire } from "@/test/realtime-wire";
import { MEMBER_SESSION } from "@/test/member-session-fixtures";
import { createDebugLegendaryLootEvent } from "@/features/settings/components/debug/debug-legendary-loot-event";
import { createRuntimeAdapter } from "@/lib/margonem-runtime/runtime-adapter";
import { bootstrapGameClient, type GameClientRuntime } from "@/bootstrap";
import { useLogsStore } from "@/store/logs.store";
import { authClient } from "@/lib/auth-client";

let runtime: GameClientRuntime | undefined;

afterEach(() => {
  act(() => runtime?.dispose());
  runtime = undefined;
  useLogsStore.getState().clearActions();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function startClient(
  installation:
    | "extension"
    | "userscript"
    | "extension with delayed interface readiness",
) {
  const engine = createNativeRuntime();
  const extension = installation !== "userscript";
  vi.stubGlobal("location", new URL("https://luvia.margonem.pl/"));

  if (extension) vi.stubGlobal("Engine", engine);
  else {
    vi.stubGlobal("g", { init: 5, worldConfig: engine.worldConfig });
    vi.stubGlobal("hero", engine.hero.d);
    vi.stubGlobal("map", engine.map.d);
    vi.stubGlobal("successData", engine.communication.parseJSON);
    vi.stubGlobal("WebSocket", RealtimeWire);
  }

  const session = Promise.withResolvers<Response>();
  let response = session.promise;
  const checking = Promise.withResolvers<void>();
  const calls: Request[] = [];
  const original = engine.communication.parseJSON;
  const legacy: Window & { successData?: (packet: string) => void } = window;

  const { f, ...drop } = createDebugLegendaryLootEvent(
    createRuntimeAdapter().getGameSnapshot(),
  );

  const send = (packet: GameEvent) =>
    extension
      ? engine.communication.parseJSON(packet)
      : legacy.successData?.(JSON.stringify(packet));

  const http: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const path = new URL(request.url).pathname;

    if (path.endsWith("/get-session")) {
      checking.resolve();

      return (await response).clone();
    }

    if (path.endsWith("/kills") || path.endsWith("/loots")) {
      calls.push(request);

      return Response.json(
        path.endsWith("/kills")
          ? { updated: 1 }
          : { id: 1, submittedGuilds: [], rejectedGuilds: [] },
      );
    }

    return Response.json(null);
  };

  if (!extension) vi.spyOn(globalThis, "fetch").mockImplementation(http);
  const atom = authClient.$store.atoms.session!;
  atom.set({ ...atom.get(), data: null, isPending: true, error: null });

  const platform = {
    fetch: http,
    createRealtime: () =>
      new RealtimeClient({
        url: "https://gateway.example.test",
        webSocketFactory: () => new RealtimeWire(),
      }),
  };

  act(() => {
    if (installation === "extension with delayed interface readiness")
      engine.interface.alreadyInitialised = false;
    startEarlyCapture();
    send({ f: { init: "1", w: f?.w } });

    if (installation !== "extension") send({ ...drop, f: { endBattle: 1 } });

    if (installation === "extension with delayed interface readiness") {
      engine.map.d = { id: 55, name: "Torneg", visibility: 30 };
      engine.interface.alreadyInitialised = true;
      send({ town: engine.map.d });
    }

    runtime = bootstrapGameClient(extension ? platform : undefined);
    authClient.$store.notify("$sessionSignal");
  });

  return {
    calls,
    session,
    checking,
    finish: () => send({ ...drop, f: { endBattle: 1 } }),
    login: () => {
      response = Promise.resolve(Response.json(MEMBER_SESSION));
      authClient.$store.notify("$sessionSignal");
    },
    original,
    currentParser: () =>
      extension ? engine.communication.parseJSON : legacy.successData,
    engine,
  };
}

async function expectFightSubmissions(calls: Request[]) {
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(
    calls.map((r) => new URL(r.url).pathname.split("/").at(-1)).sort(),
  ).toEqual(["kills", "loots"]);
}

it.each([
  "extension",
  "userscript",
  "extension with delayed interface readiness",
] as const)(
  "captures the first fight on %s before the client bundle starts",
  async (installation) => {
    const {
      calls,
      session,
      checking,
      finish,
      engine,
      original,
      currentParser,
    } = startClient(installation);

    await act(async () => checking.promise);

    if (installation === "extension") {
      finish();
      engine.map.d = { id: 55, name: "Torneg", visibility: 30 };
      engine.others.check = () => ({
        454: { d: { id: 454, account: 876, nick: "Bystander" } },
      });
      engine.communication.parseJSON({ town: engine.map.d });
    }

    await act(async () => session.resolve(Response.json(MEMBER_SESSION)));
    await expectFightSubmissions(calls);
    expect(original).toHaveBeenCalledTimes(
      installation === "userscript" ? 2 : 3,
    );
    expect(
      await calls.find((r) => r.url.endsWith("/loots"))?.json(),
    ).toMatchObject({
      location: "Ithan",
      mapPlayersSnapshot: [{ characterId: 101 }],
      characterId: "101",
      accountId: "202",
      loots: [{ stat: expect.stringContaining("rarity=legendary") }],
    });
    expect(
      useLogsStore
        .getState()
        .actions.map((a) => a.actionType)
        .sort(),
    ).toEqual(["create_kill", "create_loot"]);
    act(() => runtime?.dispose());
    expect(currentParser()).toBe(original);
  },
);

it("preserves an addon around the userscript when session resolution remounts the overlay", async () => {
  const { checking, session, currentParser, original } =
    startClient("userscript");

  await act(async () => checking.promise);
  const receiver = currentParser()!;
  const addon = vi.fn((packet: string) => receiver(packet));
  vi.stubGlobal("successData", addon);
  addon("{}");
  await act(async () => session.resolve(Response.json(null)));
  await screen.findByRole("region", { name: "Logowanie do Lootloga" });
  expect(currentParser()).toBe(addon);
  const before = margonemRuntimeBridge.getHealth().sequence;
  act(() => addon("{}"));
  expect(margonemRuntimeBridge.getHealth().sequence).toBe(before + 1);
  expect(original).toHaveBeenCalledTimes(4);
});

it("keeps a guarded addon in place across startup, idle time and resume", ({
  onTestFinished,
}) => {
  vi.useFakeTimers();
  vi.stubGlobal("location", new URL("https://luvia.margonem.pl/"));
  const engine = createNativeRuntime();
  const { communication } = engine;
  const native = communication.parseJSON;
  vi.stubGlobal("Engine", engine);
  onTestFinished(() => {
    stopRuntimeCapture();
    vi.useRealTimers();
  });
  startEarlyCapture();
  const beforeAddon = communication.parseJSON;
  const addon = vi.fn<typeof beforeAddon>(beforeAddon);
  communication.parseJSON = addon;
  let repairs = 0;

  const guard = setInterval(() => {
    if (communication.parseJSON === addon) return;
    repairs++;
    communication.parseJSON = addon;
  }, 250);

  vi.advanceTimersByTime(3_000);
  communication.parseJSON({ f: { init: "1" } });
  startRuntimeCapture();
  vi.advanceTimersByTime(60_000);
  window.dispatchEvent(new Event("focus"));
  vi.advanceTimersByTime(250);
  clearInterval(guard);
  communication.parseJSON({ f: { endBattle: 1 } });
  expect(repairs).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
  expect(margonemRuntimeBridge.getHealth()).toMatchObject({
    sequence: 2,
    earlyPackets: 1,
    reattachments: 0,
    status: "ready",
  });
  stopRuntimeCapture();
  expect(communication.parseJSON).toBe(addon);
  communication.parseJSON({ h: {} });
  expect(native).toHaveBeenCalledTimes(3);
  expect(addon).toHaveBeenCalledTimes(3);
});

it("hands buffered packets to the userscript if the extension never starts", ({
  onTestFinished,
}) => {
  vi.useFakeTimers();
  vi.stubGlobal("location", new URL("https://luvia.margonem.pl/"));
  onTestFinished(() => {
    stopRuntimeCapture();
    vi.useRealTimers();
  });
  startEarlyCapture("extension");
  const engine = createNativeRuntime();
  const native = engine.communication.parseJSON;
  vi.stubGlobal("Engine", engine);
  document.dispatchEvent(new Event("readystatechange"));
  engine.communication.parseJSON({ f: { init: "1" } });
  startUserscript(startRuntimeCapture);
  vi.advanceTimersByTime(15_000);
  engine.communication.parseJSON({ f: { endBattle: 1 } });
  expect(margonemRuntimeBridge.getHealth()).toMatchObject({
    sequence: 2,
    earlyPackets: 1,
  });
  expect(native).toHaveBeenCalledTimes(2);
});

it("keeps the first fight through a failed extension session check until a retry succeeds", async () => {
  const { calls, session, checking, finish, login } = startClient("extension");

  await act(async () => checking.promise);
  await act(async () =>
    session.resolve(Response.json({ message: "Unavailable" }, { status: 503 })),
  );
  await screen.findByText(/Nie udało się sprawdzić sesji Lootloga/u);
  finish();
  expect(calls).toHaveLength(0);
  act(login);
  await expectFightSubmissions(calls);
});

it("discards a pending fight when the extension finds no signed-in user", async () => {
  const { calls, session, checking, finish, login, engine, original } =
    startClient("extension");

  await act(async () => checking.promise);
  finish();
  expect(calls).toHaveLength(0);
  await act(async () => session.resolve(Response.json(null)));
  await waitFor(() => expect(engine.communication.parseJSON).toBe(original));
  act(login);
  await waitFor(() =>
    expect(engine.communication.parseJSON).not.toBe(original),
  );
  act(() => runtimeEventPipeline.flush());
  expect(calls).toHaveLength(0);
  expect(useLogsStore.getState().actions).toHaveLength(0);
});
