// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configureApiClients } from "@lootlog/client/transport";
import { decodeGameEvent } from "@/lib/margonem-runtime/decode-game-event";
import { useLootStore } from "@/store/game-store/loot.store";
import { useLogsStore } from "@/store/logs.store";
import { ChatEventProcessor } from "./chat-event-processor";
import type { GameEvent } from "@lootlog/margonem/game-events";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

const fetchImplementation = vi.fn<typeof globalThis.fetch>();

const shareResponse = (share: Record<string, string[]>) =>
  Response.json(share, { status: 200 });

const createChatEvent = (message: string): GameEvent => ({
  chat: {
    channels: {
      system: {
        archivedIds: [],
        msg: [{ id: 1, ts: fixedNow.getTime(), msg: message }],
      },
    },
  },
});

describe("ChatEventProcessor", () => {
  let processor: ChatEventProcessor;
  let restoreApi: () => void;

  beforeEach(() => {
    fetchImplementation.mockReset();
    fetchImplementation.mockImplementation(async () =>
      shareResponse({ "127": ["bb"] }),
    );
    restoreApi = configureApiClients({
      main: { baseUrl: "https://api.example.test", fetch: fetchImplementation },
    });
    processor = new ChatEventProcessor();
    useLootStore.setState({ lastLootId: null });
    useLogsStore.setState({ actions: [] });
  });

  afterEach(() => {
    restoreApi();
    vi.restoreAllMocks();
  });

  it("ignores events without loot distribution message", async () => {
    await processor.handle({});
    await processor.handle(createChatEvent("Brak podzialu"));
    expect(fetchImplementation).not.toHaveBeenCalled();
  });

  it("does not update loot when there is no tracked loot id", async () => {
    await processor.handle(createChatEvent("Podział łupów: test"));
    expect(fetchImplementation).not.toHaveBeenCalled();
  });

  it("updates loot and clears the tracked id despite unrelated channel updates and incomplete messages", async () => {
    useLootStore.setState({ lastLootId: 55 });
    await processor.handle(
      decodeGameEvent({
        chat: {
          channels: {
            local: { blockadeLeftSeconds: 60 },
            system: {
              archivedIds: [10],
              msg: [
                { id: 10 },
                {
                  sender: { nick: "unknown" },
                  msg: "Podział łupów: zwycięstwo",
                },
              ],
            },
          },
        },
      }),
    );

    expect(useLootStore.getState().lastLootId).toBeNull();
    const [url, options] = fetchImplementation.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.example.test/loots/55");
    expect(options?.method).toBe("PATCH");
    expect(options?.body).toBe(
      JSON.stringify({ msg: "Podział łupów: zwycięstwo" }),
    );
  });

  it("does not clear tracked id when another loot replaces it before update resolves", async () => {
    const deferred = Promise.withResolvers<Response>();
    fetchImplementation.mockReturnValue(deferred.promise);
    useLootStore.setState({ lastLootId: 55 });

    const handled = processor.handle(
      createChatEvent("Podział łupów: zwycięstwo"),
    );

    useLootStore.getState().setLastLootId(99);
    deferred.resolve(shareResponse({ "127": ["bb"] }));
    await handled;

    expect(useLogsStore.getState().actions[0]?.status).toBe("success");
    expect(useLootStore.getState().lastLootId).toBe(99);
  });

  it("keeps tracked loot when the message confirms none of its items", async () => {
    fetchImplementation.mockImplementation(async () => shareResponse({}));
    useLootStore.setState({ lastLootId: 55 });
    await processor.handle(createChatEvent("Podział łupów: poprzednia walka"));

    expect(useLogsStore.getState().actions[0]?.status).toBe("success");
    expect(useLootStore.getState().lastLootId).toBe(55);
  });

  it("logs warning and retains tracked loot when update fails", async () => {
    const consoleWarnSpy = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    useLootStore.setState({ lastLootId: 55 });
    fetchImplementation.mockRejectedValue(new Error("request failed"));
    await processor.handle(createChatEvent("Podział łupów: zwycięstwo"));

    expect(consoleWarnSpy).toHaveBeenCalledWith(
      "[ChatEventProcessor] Failed to update loot:",
      expect.any(Error),
    );
    expect(useLootStore.getState().lastLootId).toBe(55);
  });
});
