import { createAccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import type {
  PresenceWithLocation,
  ServerEvent,
} from "@lootlog/protocol/realtime";
import { Capability } from "@lootlog/schema/permissions";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { bootstrapPublicApi } from "../index";
import type { ApiEventMap } from "@lootlog/game-client-api";
import { useGlobalStore } from "@/store/global.store";
import { getSocket } from "@/lib/socket";
import { getPlayersPresenceSource } from "@/lib/players-presence-source";
import { getGuildMembersSummaryQueryOptions } from "@/hooks/api/guild-members-summary-query";
import {
  createOnlinePlayersTest,
  createOnlinePresence,
  createPresenceSnapshot,
} from "@/test/online-players-fixtures";

const scope = { guildId: "guild-1", world: "alpha" };

const membersKey = getGuildMembersSummaryQueryOptions({
  guildId: "guild-1",
}).queryKey;

const policy = (permissions: Capability[]) =>
  createAccessPolicySnapshot(
    [
      {
        guild: { id: "guild-1", ownerId: "owner" },
        roles: [{ permissions, lvlRangeFrom: 1, lvlRangeTo: 300 }],
      },
    ],
    "user",
  );

const fullPermissions = [
  Capability.LOOTLOG_ONLINE_PLAYERS_READ,
  Capability.LOOTLOG_PRESENCE_LOCATION_READ,
];

const permissionEvent = (
  accessPolicy: ReturnType<typeof policy>,
): ServerEvent => ({
  v: 1,
  type: "permissions.updated",
  data: {
    changes: [],
    organizationIds: ["guild-1"],
    subscriptionScopes: [],
    accessPolicy,
  },
});

const delta = (
  presences: PresenceWithLocation[],
  organizationId = "guild-1",
): ServerEvent => ({
  v: 1,
  type: "presence.delta",
  data: {
    organizationId,
    revision: 2,
    changes: presences.map((presence) => ({ action: "upsert", presence })),
  },
});

const remove = (
  sessionId: string,
  organizationId = "guild-1",
): ServerEvent => ({
  v: 1,
  type: "presence.delta",
  data: {
    organizationId,
    revision: 2,
    changes: [
      { action: "remove", userId: "user-1", discordId: "discord-1", sessionId },
    ],
  },
});

const getApi = () => {
  const api = window.lootlogGameClientApi;

  if (!api) throw new Error("Public API was not registered");

  return api;
};

const listener = () =>
  vi.fn<(event: ApiEventMap["online-players:changed"]) => void>();

describe("Public API presence over the realtime transport", () => {
  let harness: ReturnType<typeof createOnlinePlayersTest>;
  let teardown: () => void;
  beforeEach(async () => {
    harness = createOnlinePlayersTest();
    teardown = bootstrapPublicApi(harness.queryClient);
    getSocket().connect();
    harness.open();
    await harness.join();
    useGlobalStore.getState().setSocketState({
      connected: true,
      joined: true,
      joinedGuilds: ["guild-1"],
    });
  });
  afterEach(() => {
    teardown();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const prime = async () => {
    await getApi().getOnlinePlayers(scope);
    const received = listener();
    const unsubscribe = getApi().subscribe("online-players:changed", received);
    await vi.waitFor(() =>
      expect(harness.fetchPresence).toHaveBeenCalledTimes(2),
    );

    return { received, unsubscribe };
  };

  it("lists online characters by name without user, session or account identifiers", async () => {
    const first = createOnlinePresence();

    if (!first.character) throw new Error("Expected game character");

    const second = createOnlinePresence({
      sessionId: "session-2",
      character: {
        ...first.character,
        name: "Alt",
        characterId: "11",
        accountId: "21",
      },
    });

    harness.fetchPresence.mockResolvedValue(
      createPresenceSnapshot([first, second]),
    );
    const result = await getApi().getOnlinePlayers(scope);

    if (result.status !== "success") throw new Error("Expected success");
    expect(result.players.map(({ name }) => name)).toEqual(["Alt", "Hero"]);
    expect(result.players[1]).toStrictEqual({
      world: "alpha",
      name: "Hero",
      lvl: 123,
      icon: "hero.png",
      prof: "w",
      clan: { id: 15191, name: "Karhu", rank: 100 },
      location: { map: "Karka-han", x: 1, y: 2 },
      mapName: "Karka-han",
      isAfk: false,
      margonemAccountVerified: false,
      updatedAt: Date.parse("2026-09-01T00:00:00.000Z"),
    });
    expect(harness.fetchPresence).toHaveBeenCalledWith("guild-1", "alpha");
  });
  it("names the Organization member playing each character", async () => {
    harness.queryClient.setQueryData(membersKey, [
      { id: 1, userId: "discord-1", name: "Discord User" },
    ]);
    const result = await getApi().getOnlinePlayers(scope);

    if (result.status !== "success") throw new Error("Expected success");
    expect(result.players[0]?.member).toStrictEqual({ name: "Discord User" });
  });
  it("publishes member names once the Organization members load", async () => {
    const { received } = await prime();
    harness.queryClient.setQueryData(membersKey, [
      { id: 1, userId: "discord-1", name: "Discord User" },
    ]);
    await vi.waitFor(() => expect(received).toHaveBeenCalledOnce());
    expect(received).toHaveBeenCalledWith({
      ...scope,
      status: "success",
      players: [expect.objectContaining({ member: { name: "Discord User" } })],
    });
  });
  it("denies presence revoked while the Organization members load", async () => {
    await harness.receive(permissionEvent(policy(fullPermissions)));
    const members = Promise.withResolvers<[]>();
    void harness.queryClient.prefetchQuery({
      queryKey: membersKey,
      queryFn: () => members.promise,
    });
    const result = getApi().getOnlinePlayers(scope);
    const source = getPlayersPresenceSource(getSocket(), "guild-1", "alpha");
    await vi.waitFor(() =>
      expect(source.getSnapshot()).toMatchObject({
        hasLoaded: true,
        refreshing: false,
      }),
    );
    await harness.receive(permissionEvent(policy([])));
    members.resolve([]);
    await expect(result).resolves.toEqual({
      status: "forbidden",
      code: "ONLINE_PLAYERS_ACCESS_DENIED",
    });
  });
  it("waits for the complete first snapshot before publishing buffered live changes", async () => {
    const pending =
      Promise.withResolvers<ReturnType<typeof createPresenceSnapshot>>();

    harness.fetchPresence.mockReturnValue(pending.promise);
    const received = listener();
    getApi().subscribe("online-players:changed", received);
    const result = getApi().getOnlinePlayers(scope);
    await vi.waitFor(() =>
      expect(harness.fetchPresence).toHaveBeenCalledOnce(),
    );
    await harness.receive(
      delta([createOnlinePresence({ location: { map: "Ithan" } })]),
    );
    expect(received).not.toHaveBeenCalled();
    pending.resolve(createPresenceSnapshot());
    await result;
    expect(received).toHaveBeenCalledOnce();
    expect(received).toHaveBeenCalledWith({
      ...scope,
      status: "success",
      players: [expect.objectContaining({ mapName: "Ithan" })],
    });
  });
  it("returns an empty successful snapshot", async () => {
    harness.fetchPresence.mockResolvedValue(createPresenceSnapshot([]));
    await expect(getApi().getOnlinePlayers(scope)).resolves.toEqual({
      status: "success",
      players: [],
    });
  });
  it("returns transport access denial as a domain result", async () => {
    harness.fetchPresence.mockRejectedValue(new Error("Access denied"));
    await expect(getApi().getOnlinePlayers(scope)).resolves.toEqual({
      status: "forbidden",
      code: "ONLINE_PLAYERS_ACCESS_DENIED",
    });
  });
  it("returns independently cloned nested data", async () => {
    const first = await getApi().getOnlinePlayers(scope);
    const second = await getApi().getOnlinePlayers(scope);

    if (first.status !== "success" || second.status !== "success")
      throw new Error("Expected success");
    expect(first.players).not.toBe(second.players);
    expect(first.players[0]).not.toBe(second.players[0]);
    expect(first.players[0]?.location).not.toBe(second.players[0]?.location);
  });
  it("rejects invalid scopes before sending a request", async () => {
    await expect(
      getApi().getOnlinePlayers({ guildId: " ", world: "alpha" }),
    ).rejects.toThrow("guildId must be a non-empty string");
    await expect(
      getApi().getOnlinePlayers({ guildId: "guild-1", world: "" }),
    ).rejects.toThrow("world must be a non-empty string");
    expect(harness.fetchPresence).not.toHaveBeenCalled();
  });
  it("rejects before the gateway join completes", async () => {
    useGlobalStore.getState().setSocketState({ joined: false });
    await expect(getApi().getOnlinePlayers(scope)).rejects.toThrow(
      "gateway socket is not ready",
    );
    expect(harness.fetchPresence).not.toHaveBeenCalled();
  });
  it("rejects after both acknowledgement deadlines expire", async () => {
    vi.useFakeTimers();
    harness.fetchPresence.mockImplementation(() => new Promise(() => {}));
    await Promise.all([
      expect(getApi().getOnlinePlayers(scope)).rejects.toThrow(
        /timeout|timed out/i,
      ),
      vi.advanceTimersByTimeAsync(13_000),
    ]);
    expect(harness.fetchPresence).toHaveBeenCalledTimes(2);
  });
  it.each([
    {
      outcome: "success",
      expected: {
        status: "success",
        players: [expect.objectContaining({ mapName: "Ithan" })],
      },
    },
    {
      outcome: "timeout",
      expected: expect.stringMatching(/timeout|timed out/i),
    },
  ])(
    "keeps occupied maps live while a same-connection public fetch ends with $outcome",
    async ({ outcome, expected }) => {
      await harness.join(["guild-1"], policy(fullPermissions));
      const source = getPlayersPresenceSource(getSocket(), "guild-1", "alpha");
      const release = source.retain();
      await source.refresh();
      const changed = vi.fn();
      const unsubscribe = source.subscribeMap("Karka-han", changed);
      expect(source.getMapOccupancy("Karka-han")).toBeDefined();

      const pending =
        Promise.withResolvers<ReturnType<typeof createPresenceSnapshot>>();

      harness.fetchPresence.mockReturnValue(pending.promise);
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

      const refresh = getApi()
        .getOnlinePlayers(scope)
        .catch((error) => (error instanceof Error ? error.message : error));

      expect(source.getMapOccupancy("Karka-han")).toBeDefined();
      expect(changed).not.toHaveBeenCalled();
      await harness.receive(
        delta([createOnlinePresence({ location: { map: "Ithan" } })]),
      );
      expect(source.getMapOccupancy("Karka-han")).toBeUndefined();
      expect(source.getMapOccupancy("Ithan")).toBeDefined();

      if (outcome === "timeout") {
        await vi.advanceTimersByTimeAsync(13_000);
      } else {
        pending.resolve(createPresenceSnapshot());
      }

      expect(await refresh).toEqual(expected);
      expect(source.getMapOccupancy("Ithan")).toBeDefined();
      await harness.receive(delta([createOnlinePresence()]));
      expect(source.getMapOccupancy("Ithan")).toBeUndefined();
      expect(source.getMapOccupancy("Karka-han")).toBeDefined();
      unsubscribe();
      release();
    },
  );
  it("publishes a full scope snapshot for a matching live update", async () => {
    const { received } = await prime();
    await harness.receive(
      delta([createOnlinePresence({ isAfk: true, lastSeen: 2 })]),
    );
    expect(received).toHaveBeenCalledOnce();
    expect(received).toHaveBeenCalledWith({
      ...scope,
      status: "success",
      players: [expect.objectContaining({ isAfk: true })],
    });
  });
  it("ignores unrelated scopes and removes an offline character", async () => {
    const { received } = await prime();
    await harness.receive(delta([createOnlinePresence()], "guild-2"));
    expect(received).not.toHaveBeenCalled();
    await harness.receive(delta([createOnlinePresence({ status: "offline" })]));
    expect(received).toHaveBeenCalledOnce();
    expect(received).toHaveBeenCalledWith({
      ...scope,
      status: "success",
      players: [],
    });
  });
  it("removes only the matching organization session when an offline frame omits world", async () => {
    const first = createOnlinePresence();

    if (!first.character) throw new Error("Expected game character");
    harness.fetchPresence.mockResolvedValue(
      createPresenceSnapshot([
        first,
        createOnlinePresence({
          sessionId: "session-2",
          character: { ...first.character, name: "Alt", characterId: "11" },
        }),
      ]),
    );
    const { received } = await prime();
    await harness.receive(remove("session-1", "guild-2"), remove("missing"));
    expect(received).not.toHaveBeenCalled();
    await harness.receive(remove("session-1"));
    expect(received).toHaveBeenCalledOnce();
    expect(received).toHaveBeenCalledWith({
      ...scope,
      status: "success",
      players: [expect.objectContaining({ name: "Alt" })],
    });
  });
  it("deduplicates unchanged live snapshots", async () => {
    const { received } = await prime();
    await harness.receive(delta([createOnlinePresence()]));
    expect(received).not.toHaveBeenCalled();
  });
  it("ignores timer-only policy changes and immediately denies revoked presence", async () => {
    await harness.receive(permissionEvent(policy(fullPermissions)));
    const { received } = await prime();
    await harness.receive(
      permissionEvent(
        policy([...fullPermissions, Capability.LOOTLOG_TIMERS_READ]),
      ),
    );
    expect(received).not.toHaveBeenCalled();
    expect(harness.fetchPresence).toHaveBeenCalledTimes(2);
    await harness.receive(permissionEvent(policy([])));
    expect(received).toHaveBeenCalledWith({
      ...scope,
      status: "forbidden",
      code: "ONLINE_PLAYERS_ACCESS_DENIED",
    });
    await expect(getApi().getOnlinePlayers(scope)).resolves.toEqual({
      status: "forbidden",
      code: "ONLINE_PLAYERS_ACCESS_DENIED",
    });
    expect(harness.fetchPresence).toHaveBeenCalledTimes(2);
  });
  it("uses current policy after reactivation and cannot restore revoked data through live frames", async () => {
    await harness.receive(permissionEvent(policy(fullPermissions)));
    const { received, unsubscribe } = await prime();
    unsubscribe();
    await harness.receive(
      permissionEvent(policy([Capability.LOOTLOG_ONLINE_PLAYERS_READ])),
    );

    const unsubscribeBasic = getApi().subscribe(
      "online-players:changed",
      received,
    );

    await vi.waitFor(() =>
      expect(harness.fetchPresence).toHaveBeenCalledTimes(3),
    );
    await harness.receive(
      delta([
        createOnlinePresence({
          isAfk: true,
          location: { map: "Secret", x: 7, y: 8 },
        }),
      ]),
    );
    const basic = received.mock.calls.at(-1)?.[0];

    if (basic?.status !== "success")
      throw new Error("Expected restricted success");
    expect(basic.players[0]?.mapName).toBeUndefined();
    expect(basic.players[0]?.location).toBeUndefined();
    await harness.receive(
      permissionEvent(policy([])),
      delta([createOnlinePresence()]),
    );
    expect(received.mock.calls.at(-1)?.[0]).toMatchObject({
      status: "forbidden",
    });
    unsubscribeBasic();
    await harness.receive(permissionEvent(policy(fullPermissions)));
    getApi().subscribe("online-players:changed", received);
    await vi.waitFor(() => {
      const restored = received.mock.calls.at(-1)?.[0];
      expect(
        restored?.status === "success" && restored.players[0]?.mapName,
      ).toBe("Karka-han");
    });
  });
  it("refreshes tracked scopes after a socket rejoin", async () => {
    const { received } = await prime();
    useGlobalStore
      .getState()
      .setSocketState({ connected: false, joined: false });
    harness.fetchPresence.mockResolvedValue(
      createPresenceSnapshot([createOnlinePresence({ isAfk: true })]),
    );
    useGlobalStore.getState().setSocketState({ connected: true, joined: true });
    await harness.join(["guild-1"], policy(fullPermissions));
    await vi.waitFor(() => expect(received).toHaveBeenCalledOnce());
    expect(received).toHaveBeenCalledWith(
      expect.objectContaining({ status: "success" }),
    );
  });
  it("keeps remaining subscribers active and stops delivery after the last unsubscribe", async () => {
    const { received, unsubscribe } = await prime();
    const second = listener();

    const unsubscribeSecond = getApi().subscribe(
      "online-players:changed",
      second,
    );

    unsubscribe();
    await harness.receive(delta([createOnlinePresence({ isAfk: true })]));
    expect(received).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
    unsubscribeSecond();
    await harness.receive(delta([createOnlinePresence()]));
    expect(second).toHaveBeenCalledOnce();
  });
  it("keeps presence delivery active when another event unsubscribes", async () => {
    const { received } = await prime();
    getApi().subscribe("ready", vi.fn<() => void>())();
    await harness.receive(delta([createOnlinePresence({ isAfk: true })]));
    expect(received).toHaveBeenCalledOnce();
  });
});
