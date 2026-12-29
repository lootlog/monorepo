import { OrganizationPresence } from "./organization-presence";
import {
  createTestAccessPolicy,
  createTestGateway,
} from "@/lib/testing/gateway";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { RealtimeClient, type BasicPresence } from "@lootlog/client/realtime";
import { createAccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { GatewayClient } from "./gateway-client";

const presence: BasicPresence = {
  userId: "internal-user",
  discordId: "discord-member",
  sessionId: "session-1",
  organizationIds: ["organization-1"],
  platform: "web-app",
  status: "online",
  confidence: "reported",
  isAfk: false,
  lastSeen: 1,
};

afterEach(() => vi.restoreAllMocks());

it("publishes each live frame atomically under the Discord identity and ignores legacy snapshots", async () => {
  const gateway = createTestGateway();
  const store = OrganizationPresence.for(gateway.socket, "organization-1");

  const game = {
    ...presence,
    platform: "game",
    sessionId: "game-1",
    character: {
      world: "alpha",
      name: "Hero",
      lvl: 100,
      icon: "hero.gif",
      characterId: "10",
      accountId: "20",
      prof: "w",
    },
  } satisfies BasicPresence;

  const snapshot = {
    organizationId: "organization-1",
    revision: 1,
    presences: [presence, game],
  };

  gateway.request.mockResolvedValueOnce({ ...snapshot, presences: [] });
  const listener = vi.fn(store.getSnapshot);
  const unsubscribe = store.subscribe(listener);
  await vi.waitFor(() => expect(store.getSnapshot().status).toBe("ready"));
  listener.mockClear();

  gateway.deliver({ v: 1, type: "presence.snapshot", data: snapshot });
  expect(listener).not.toHaveBeenCalled();

  gateway.deliver({
    v: 1,
    type: "presence.delta",
    data: {
      organizationId: "organization-1",
      revision: 2,
      changes: [
        { action: "upsert", presence },
        { action: "upsert", presence: game },
      ],
    },
  });
  const online = store.getSnapshot();
  expect(listener).toHaveBeenCalledTimes(1);
  expect(online.web?.get("discord-member")).toEqual(new Set(["session-1"]));
  expect(online.game?.get("discord-member")?.[0]?.sessionId).toBe("game-1");

  gateway.deliver({
    v: 1,
    type: "presence.delta",
    data: {
      organizationId: "organization-1",
      revision: 3,
      changes: snapshot.presences.map(({ userId, discordId, sessionId }) => ({
        action: "remove",
        userId,
        discordId,
        sessionId,
      })),
    },
  });
  expect(listener).toHaveBeenCalledTimes(2);
  expect(store.getSnapshot().web?.size).toBe(0);
  expect(store.getSnapshot().game?.size).toBe(0);
  expect(online.web?.get("discord-member")).toEqual(new Set(["session-1"]));
  expect(online.game?.get("discord-member")?.[0]?.sessionId).toBe("game-1");
  unsubscribe();
});

it("delivers complete feed entries without turning them into loot invalidation signals", () => {
  const subscribe = vi.spyOn(RealtimeClient.prototype, "subscribe");
  const client = new GatewayClient();
  const deliver = subscribe.mock.calls[0]?.[0];
  const entryHandler = vi.fn();
  const lootHandler = vi.fn();
  client.on("feed.entry", entryHandler);
  client.on("loot.created", lootHandler);

  const entry = {
    id: "kill:organization-1:world:1:minute",
    version: 2,
    type: "kill" as const,
    count: 2,
    occurredAt: "2026-09-06T12:00:00Z",
    world: "world",
    guild: { id: "organization-1", name: "Organization", vanityUrl: null },
    npc: { id: 1, name: "Hero", type: "HERO", lvl: 100, icon: null },
  };

  deliver?.({ v: 1, type: "feed.entry", data: entry });
  expect(entryHandler).toHaveBeenCalledWith(entry);
  expect(lootHandler).not.toHaveBeenCalled();
});

it("treats the first access policy as the page's baseline and reports later revocations", () => {
  vi.spyOn(RealtimeClient.prototype, "request").mockResolvedValue(undefined);
  const subscribe = vi.spyOn(RealtimeClient.prototype, "subscribe");
  const client = new GatewayClient();
  const deliver = subscribe.mock.calls[0]?.[0];
  const handler = vi.fn();
  client.on("join", handler);

  const joined = (permissions: Capability[]) =>
    deliver?.({
      v: 1,
      type: "session.joined",
      data: {
        connectionId: "connection-1",
        organizationIds: ["organization-1"],
        subscriptionScopes: [],
        accessPolicy: createTestAccessPolicy(["organization-1"], permissions),
      },
    });

  joined([Capability.LOOTLOG_LOOTS_READ]);
  expect(handler).toHaveBeenLastCalledWith(
    expect.objectContaining({ accessPolicyChanges: [] }),
  );

  joined([]);
  expect(handler).toHaveBeenLastCalledWith(
    expect.objectContaining({
      accessPolicyChanges: [
        expect.objectContaining({
          organizationId: "organization-1",
          restricted: true,
        }),
      ],
    }),
  );
});

it("keeps a permissions update without a baseline unknown so stale caches are cleared", () => {
  const subscribe = vi.spyOn(RealtimeClient.prototype, "subscribe");
  const client = new GatewayClient();
  const deliver = subscribe.mock.calls[0]?.[0];
  const handler = vi.fn();
  client.on("access.updated", handler);

  deliver?.({
    v: 1,
    type: "permissions.updated",
    data: {
      changes: [],
      organizationIds: [],
      subscriptionScopes: [],
      accessPolicy: createAccessPolicySnapshot([], "discord-member"),
    },
  });
  expect(handler).toHaveBeenLastCalledWith(
    expect.objectContaining({ accessPolicyChanges: undefined }),
  );
});

it.each([
  { joins: 1, delay: 200, recover: false },
  { joins: 1, delay: 5_000, recover: true },
  { joins: 2, delay: 200, recover: true },
])(
  "asks listeners to recover after join $joins arriving $delay ms after connecting: $recover",
  ({ joins, delay, recover }) => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    vi.spyOn(RealtimeClient.prototype, "connect").mockReturnValue(undefined);
    vi.spyOn(RealtimeClient.prototype, "request").mockResolvedValue(undefined);
    const subscribe = vi.spyOn(RealtimeClient.prototype, "subscribe");
    const client = new GatewayClient();
    const deliver = subscribe.mock.calls[0]?.[0];
    const handler = vi.fn();
    client.on("join", handler);
    client.connect();
    vi.advanceTimersByTime(delay);

    for (let join = 0; join < joins; join++)
      deliver?.({
        v: 1,
        type: "session.joined",
        data: {
          connectionId: "connection-1",
          organizationIds: ["organization-1"],
          subscriptionScopes: [],
          accessPolicy: createAccessPolicySnapshot([], "discord-member"),
        },
      });

    expect(handler).toHaveBeenLastCalledWith(
      expect.objectContaining({ recover }),
    );
  },
);
