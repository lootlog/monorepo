import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  LOG_VALUE_BYTE_CAP,
  runLoggedRequest,
  serializeLogValue,
  runSingleLoggedAction,
  startLoggedAction,
} from "@/lib/logs/log-actions";
import { useLogsStore } from "@/store/logs.store";

const retry = {
  maxAttempts: 3,
  retryableStatuses: [408, 425, 429, 500, 502, 503, 504],
  getDelayMs: () => 0,
};

describe("log actions retry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useLogsStore.getState().clearActions();
  });

  it("retries network errors and logs each attempt in one action", async () => {
    const execute = vi
      .fn<() => Promise<{ ok: boolean }>>()
      .mockRejectedValueOnce(new Error("net::ERR_CONNECTION_CLOSED"))
      .mockResolvedValueOnce({ ok: true });

    await expect(
      runSingleLoggedAction({
        actionType: "create_loot",
        actionPayload: { item: "legendary" },
        request: {
          method: "POST",
          endpoint: "/loots",
          payload: { item: "legendary" },
        },
        execute,
        retry,
      }),
    ).resolves.toEqual({ ok: true });

    expect(execute).toHaveBeenCalledTimes(2);

    const [action] = useLogsStore.getState().actions;
    expect(action).toMatchObject({
      actionType: "create_loot",
      status: "success",
    });
    expect(action!.requests).toEqual([
      expect.objectContaining({
        status: "error",
        statusCode: null,
        response: { message: "net::ERR_CONNECTION_CLOSED" },
      }),
      expect.objectContaining({
        status: "success",
        statusCode: null,
        response: { ok: true },
      }),
    ]);
  });

  it("does not invalidate the log view again after recording the successful request", async () => {
    const action = startLoggedAction({
      actionType: "create_loot",
      payload: { item: "legendary" },
    });

    await runLoggedRequest({
      action,
      endpoint: "/loots",
      method: "POST",
      payload: { item: "legendary" },
      request: () => Promise.resolve({ id: 15 }),
    });

    const recorded = useLogsStore.getState().actions;
    action.complete({ status: "success" });
    expect(useLogsStore.getState().actions).toBe(recorded);
  });

  it("logs a partially failed multi-request action", async () => {
    const action = startLoggedAction({
      actionType: "send_chat_message",
      payload: { guildCount: 2 },
    });

    const error = { message: "Guild unavailable", status: 503 };

    await expect(
      runLoggedRequest({
        action,
        endpoint: "/guilds/123/chat-messages",
        method: "POST",
        payload: {},
        request: () => Promise.reject(error),
      }),
    ).rejects.toBe(error);
    await runLoggedRequest({
      action,
      endpoint: "/guilds/456/chat-messages",
      method: "POST",
      payload: {},
      request: () => Promise.resolve({ id: "message-1" }),
    });
    action.complete({ status: "partial" });

    expect(useLogsStore.getState().actions[0]).toMatchObject({
      actionType: "send_chat_message",
      status: "partial",
      requests: [
        expect.objectContaining({
          endpoint: "/guilds/123/chat-messages",
          status: "error",
          statusCode: 503,
        }),
        expect.objectContaining({
          endpoint: "/guilds/456/chat-messages",
          status: "success",
        }),
      ],
    });
  });

  it("retries transient HTTP statuses", async () => {
    const execute = vi
      .fn<() => Promise<{ battleId: string }>>()
      .mockRejectedValueOnce({
        message: "Bad gateway",
        status: 502,
        data: { message: "upstream closed" },
      })
      .mockResolvedValueOnce({ battleId: "battle-1" });

    await runSingleLoggedAction({
      actionType: "create_battle",
      actionPayload: { battle: "payload" },
      request: {
        method: "POST",
        endpoint: "/battles",
        payload: { battle: "payload" },
      },
      execute,
      retry,
    });

    expect(execute).toHaveBeenCalledTimes(2);
    expect(useLogsStore.getState().actions[0]!.requests).toHaveLength(2);
  });

  it("does not retry validation or auth failures", async () => {
    const execute = vi.fn<() => Promise<never>>().mockRejectedValueOnce({
      message: "Bad request",
      status: 400,
      data: { message: "invalid payload" },
    });

    await expect(
      runSingleLoggedAction({
        actionType: "create_kill",
        actionPayload: { npc: "boss" },
        request: {
          method: "POST",
          endpoint: "/kills",
          payload: { npc: "boss" },
        },
        execute,
        retry,
      }),
    ).rejects.toMatchObject({
      status: 400,
    });

    expect(execute).toHaveBeenCalledTimes(1);
    expect(useLogsStore.getState().actions[0]).toMatchObject({
      actionType: "create_kill",
      status: "error",
      requests: [
        expect.objectContaining({
          endpoint: "/kills",
          status: "error",
          statusCode: 400,
        }),
      ],
    });
  });
});

describe("log value retention", () => {
  it("omits undefined object fields instead of exporting them as strings", () => {
    expect(
      serializeLogValue({
        partyGathering: undefined,
        respBaseSeconds: 561,
        respawnRandomness: undefined,
      }),
    ).toEqual({
      respBaseSeconds: 561,
    });
  });

  it("serializes cyclic and oversized values into a bounded diagnostic", () => {
    type CyclicPayload = {
      events: Array<{ index: number; message: string }>;
      self?: CyclicPayload;
    };

    const payload: CyclicPayload = {
      events: Array.from({ length: 1_100 }, (_, index) => ({
        index,
        message: "x".repeat(20_000),
      })),
    };

    payload.self = payload;

    const serialized = serializeLogValue(payload);

    const serializedBytes = new TextEncoder().encode(
      JSON.stringify(serialized),
    ).byteLength;

    expect(serializedBytes).toBeLessThanOrEqual(LOG_VALUE_BYTE_CAP);
    expect(JSON.stringify(serialized)).toContain("truncated");
  });
});
