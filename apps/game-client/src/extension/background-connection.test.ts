import { ownerAccessPolicy, publishedPresence } from "@/test/realtime-wire";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  RealtimeClient,
  type RealtimeWebSocket,
} from "@lootlog/client/realtime";
import {
  decodeRealtimeFrame,
  encodeRealtimeFrame,
} from "@lootlog/protocol/realtime/codec";
import { API_URL } from "@/config/api";
import { createBackgroundConnection } from "./background-connection";
import {
  decodeMessage,
  encodeMessage,
  decodeExtensionMessage,
  type ExtensionMessage,
  type ExtensionRequest,
} from "./protocol";

class Socket implements RealtimeWebSocket {
  private readonly target = new EventTarget();
  readyState = 0;
  sent: string[] = [];
  addEventListener(
    type: "open" | "close" | "message" | "error",
    listener: (event: { readonly data?: unknown }) => void,
  ) {
    this.target.addEventListener(type, (event) =>
      listener(event instanceof MessageEvent ? { data: event.data } : {}),
    );
  }
  send(data: string) {
    this.sent.push(data);
  }
  open() {
    this.readyState = 1;
    this.target.dispatchEvent(new Event("open"));
  }
  close() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.target.dispatchEvent(new Event("close"));
  }
  respond(data: unknown) {
    const bytes = this.sent.at(-1);

    if (bytes === undefined) throw new Error("No request sent");
    const frame = decodeRealtimeFrame(bytes);

    if (!("requestId" in frame) || !frame.requestId)
      throw new Error("Expected request ID");
    this.target.dispatchEvent(
      new MessageEvent("message", {
        data: encodeRealtimeFrame({
          v: 1,
          requestId: frame.requestId,
          status: "success",
          data,
        }),
      }),
    );
  }
}

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function setup() {
  const socket = new Socket();
  const factory = vi.fn<() => Socket>(() => socket);

  const realtime = new RealtimeClient({
    url: "https://gateway.lootlog.pl",
    webSocketFactory: factory,
  });

  const messages: ExtensionMessage[] = [];

  const connection = createBackgroundConnection(realtime, (raw) =>
    messages.push(decodeExtensionMessage(decodeMessage(raw))),
  );

  cleanups.push(() => connection.dispose());

  return {
    socket,
    messages,
    factory,
    connection,
    receive: (request: ExtensionRequest) =>
      connection.receive(encodeMessage(request)),
  };
}

describe("background connection", () => {
  it("forwards measured automatic heartbeats and clears latency after a failed heartbeat", async () => {
    vi.useFakeTimers();
    let now = 1_000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const bridge = setup();
    await bridge.receive({ type: "connect", id: "connect" });
    bridge.socket.open();

    const publication = bridge.receive({
      type: "command",
      id: "publish",
      command: {
        v: 1,
        requestId: "page-command",
        type: "presence.publish",
        data: { organizationIds: ["organization"] },
      },
    });

    bridge.socket.respond(publishedPresence("session"));
    await publication;
    await vi.advanceTimersByTimeAsync(25_000);
    now += 37;
    bridge.socket.respond({ lastSeen: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(bridge.messages).toContainEqual({
      type: "heartbeat-latency",
      latencyMs: 37,
    });
    expect(bridge.socket.sent.map(decodeRealtimeFrame)).toEqual([
      expect.objectContaining({ type: "presence.publish" }),
      expect.objectContaining({ type: "presence.heartbeat" }),
    ]);
    await vi.advanceTimersByTimeAsync(45_000);
    expect(
      bridge.messages
        .filter((message) => message.type === "heartbeat-latency")
        .at(-1),
    ).toEqual({ type: "heartbeat-latency", latencyMs: null });
  });

  it("handles validated join and presence commands with a cookie-authenticated handshake", async () => {
    const bridge = setup();
    await bridge.receive({ type: "connect", id: "connect" });
    await vi.waitFor(() => expect(bridge.factory).toHaveBeenCalledOnce());
    bridge.socket.open();

    const join = bridge.receive({
      type: "command",
      id: "join",
      command: {
        v: 1,
        requestId: "page-command",
        type: "session.join",
        data: {
          world: "jaruna",
          margonemAccountProof: { proof: "current-document" },
        },
      },
    });

    bridge.socket.respond({
      connectionId: "connection-1",
      organizationIds: ["organization"],
      subscriptionScopes: [],
      accessPolicy: ownerAccessPolicy(["organization"]),
    });
    await join;

    const presence = bridge.receive({
      type: "command",
      id: "presence",
      command: {
        v: 1,
        requestId: "page-command",
        type: "presence.fetch",
        data: {
          organizationId: "organization",
          world: "jaruna",
          delivery: "response",
        },
      },
    });

    const snapshot = {
      organizationId: "organization",
      world: "jaruna",
      revision: 1,
      presences: [],
    };

    bridge.socket.respond(snapshot);
    await presence;

    const patrol = bridge.receive({
      type: "command",
      id: "patrol",
      command: {
        v: 1,
        requestId: "guard",
        type: "event.patrol",
        data: {
          organizationId: "organization",
          world: "jaruna",
          mapId: 7,
          npcLevel: 100,
          npcType: "HERO",
          npcName: "Młody Smok",
          cycle: 123,
          action: "observe",
          points: [11],
          required: [11, 12],
        },
      },
    });

    const checked = { at: 123, records: [] };
    bridge.socket.respond(checked);
    await patrol;
    expect(bridge.messages).toContainEqual({
      type: "result",
      id: "patrol",
      data: checked,
    });

    const follow = bridge.receive({
      type: "command",
      id: "follow",
      command: {
        v: 1,
        requestId: "page-command",
        type: "subscription.subscribe",
        data: { topic: "global.chat.world", world: "jaruna" },
      },
    });

    bridge.socket.respond({
      scope: { topic: "global.chat.world", world: "jaruna" },
    });
    await follow;
    expect(bridge.messages).toContainEqual({
      type: "result",
      id: "presence",
      data: snapshot,
    });
    expect(bridge.messages).toContainEqual({ type: "state", state: "ready" });
    expect(bridge.factory).toHaveBeenCalledWith("wss://gateway.lootlog.pl/ws", [
      "lootlog.realtime.json.v1",
    ]);
    expect(
      bridge.socket.sent.map((frame) => decodeRealtimeFrame(frame)),
    ).toEqual([
      expect.objectContaining({
        type: "session.join",
        data: {
          world: "jaruna",
          margonemAccountProof: { proof: "current-document" },
        },
      }),
      expect.objectContaining({
        type: "presence.fetch",
        data: {
          organizationId: "organization",
          world: "jaruna",
          delivery: "response",
        },
      }),
      expect.objectContaining({ type: "event.patrol" }),
      expect.objectContaining({
        type: "subscription.subscribe",
        data: { topic: "global.chat.world", world: "jaruna" },
      }),
    ]);
  });

  it.each([
    { v: 1, type: "session.join", data: { world: 42 } },
    { v: 1, type: "presence.heartbeat", data: { sessionId: "session" } },
    {
      v: 1,
      type: "subscription.subscribe",
      data: { topic: "organization.chat", organizationId: "organization" },
    },
    {
      v: 1,
      type: "permissions.updated",
      data: {
        accessPolicy: ownerAccessPolicy([]),
        changes: [],
        organizationIds: [],
        subscriptionScopes: [],
      },
    },
    { v: 1, requestId: "fake", status: "success", data: {} },
  ])(
    "rejects invalid or unsupported page commands before sending to the socket",
    async (command) => {
      const bridge = setup();
      await bridge.receive({ type: "command", id: "invalid", command });
      expect(bridge.messages).toContainEqual(
        expect.objectContaining({ type: "error", id: "invalid" }),
      );
      expect(bridge.socket.sent).toHaveLength(0);
    },
  );

  it("aborts HTTP when its document disconnects and suppresses stale responses", async () => {
    const bridge = setup();
    let requestSignal: AbortSignal | null | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation((_input, init) => {
      requestSignal = init?.signal;

      return new Promise((_resolve, reject) =>
        requestSignal?.addEventListener(
          "abort",
          () => reject(new DOMException("Aborted", "AbortError")),
          { once: true },
        ),
      );
    });

    const pending = bridge.receive({
      type: "http",
      id: "pending",
      request: {
        url: `${API_URL}/loots`,
        method: "POST",
        headers: {},
        body: "{}",
      },
    });

    bridge.connection.dispose();
    await pending;
    expect(requestSignal?.aborted).toBe(true);
    expect(
      bridge.messages.filter(
        (message) => "id" in message && message.id === "pending",
      ),
    ).toHaveLength(0);
  });

  it("executes a pending mutation ID only once", async () => {
    const bridge = setup();
    const response = Promise.withResolvers<Response>();

    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockReturnValue(response.promise);

    const request: ExtensionRequest = {
      type: "http",
      id: "same",
      request: {
        url: `${API_URL}/loots`,
        method: "POST",
        headers: {},
        body: "{}",
      },
    };

    const first = bridge.receive(request);
    await bridge.receive(request);
    response.resolve(Response.json({ id: 1 }));
    await first;
    expect(fetcher).toHaveBeenCalledOnce();
    expect(
      bridge.messages.filter(
        (message) => "id" in message && message.id === "same",
      ),
    ).toHaveLength(1);
  });
});
