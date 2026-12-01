import { QueryClient } from "@tanstack/react-query";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { bootstrapPublicApi } from "../index";
import { useGlobalStore } from "@/store/global.store";
import { queryKeys } from "@/lib/query-keys";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { airTagReceiveController } from "@/features/air-tags/air-tag-receive-controller";
import { NpcTypeEnum } from "@lootlog/schema/npc-type";
import type { AirTagTarget } from "@lootlog/schema/air-tag";
import {
  getMembersControllerGetGuildMembersSummaryQueryKey,
  type UserCurrentGuildResponseDtoOutput,
} from "@lootlog/client/main";

import type { Timer } from "@/api/timers.api";
import type { ApiEventMap } from "@lootlog/game-client-api";

const makeGuild = (
  overrides?: Partial<UserCurrentGuildResponseDtoOutput>,
): UserCurrentGuildResponseDtoOutput => {
  const guild: UserCurrentGuildResponseDtoOutput = {
    id: "guild-1",
    name: "Test Guild",
    icon: "icon.png",
    vanityUrl: "test-guild",
    ownerId: "owner-1",
    publicStatsCardEnabled: false,
    hasLootlogAccess: true,
    isAccessDataStale: false,
  };

  return {
    ...guild,
    ...overrides,
  };
};

const makeMember = () => ({
  id: 1,
  userId: "user-1",
  guildId: "guild-1",
  type: "member",
  name: "Tester",
  avatar: null,
  active: true,
  roles: [],
  updatedAt: "2026-01-01T11:00:00.000Z",
});

const makeNpc = () => ({
  id: 100,
  name: "Dragon",
  lvl: 50,
  prof: "warrior",
  icon: "dragon.png",
  wt: 3600,
  type: NpcTypeEnum.ELITE,
  location: "Cave",
  margonemType: 2,
});

const makeTimer = (overrides?: Partial<Timer>): Timer => ({
  timerKey: "timer-1",
  npcId: 100,
  npc: makeNpc(),
  member: makeMember(),
  world: "tempest",
  guildId: "guild-1",
  minSpawnTime: "2026-01-01T12:00:00.000Z",
  maxSpawnTime: "2026-01-01T13:00:00.000Z",
  updatedAt: "2026-01-01T11:00:00.000Z",
  wasReset: false,
  ...overrides,
});

const getPublicApi = () => {
  const publicApi = window.lootlogGameClientApi;

  if (!publicApi) {
    throw new Error("Public API was not registered");
  }

  return publicApi;
};

describe("Public API", () => {
  let queryClient: QueryClient;
  let teardown: () => void;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    useGlobalStore.setState({
      gameState: { gameInitialized: false },
      socketState: { connected: false, joined: false, joinedGuilds: [] },
    });
    teardown = bootstrapPublicApi(queryClient);
  });

  afterEach(() => {
    teardown();
    queryClient.clear();
  });

  describe("registration", () => {
    it("registers API on window", () => {
      expect(window.lootlogGameClientApi).toBeDefined();
    });

    it("has correct apiVersion", () => {
      expect(getPublicApi().apiVersion).toBe(2);
    });

    it("is frozen", () => {
      expect(Object.isFrozen(window.lootlogGameClientApi)).toBe(true);
    });

    it("starts with ready = false", () => {
      expect(getPublicApi().ready).toBe(false);
    });

    it("removes API on teardown", () => {
      teardown();
      expect(window.lootlogGameClientApi).toBeUndefined();
      teardown = bootstrapPublicApi(queryClient);
    });

    it("keeps backing subscriptions idle until the first listener", () => {
      teardown();

      const querySubscribeSpy = vi.spyOn(
        queryClient.getQueryCache(),
        "subscribe",
      );

      const storeSubscribeSpy = vi.spyOn(useGlobalStore, "subscribe");
      teardown = bootstrapPublicApi(queryClient);

      expect(querySubscribeSpy).not.toHaveBeenCalled();
      expect(storeSubscribeSpy).not.toHaveBeenCalled();

      const unsubscribeGuilds = getPublicApi().subscribe(
        "guilds:changed",
        vi.fn<() => void>(),
      );

      const unsubscribeTimers = getPublicApi().subscribe(
        "timers:changed",
        vi.fn<() => void>(),
      );

      const unsubscribeReady = getPublicApi().subscribe(
        "ready",
        vi.fn<() => void>(),
      );

      expect(querySubscribeSpy).toHaveBeenCalledOnce();
      expect(storeSubscribeSpy).toHaveBeenCalledOnce();

      unsubscribeGuilds();

      const unsubscribeGuildsAgain = getPublicApi().subscribe(
        "guilds:changed",
        vi.fn<() => void>(),
      );

      expect(querySubscribeSpy).toHaveBeenCalledOnce();

      unsubscribeGuildsAgain();
      unsubscribeTimers();
      unsubscribeReady();

      const unsubscribeAfterIdle = getPublicApi().subscribe(
        "guilds:changed",
        vi.fn<() => void>(),
      );

      expect(querySubscribeSpy).toHaveBeenCalledTimes(2);
      unsubscribeAfterIdle();
    });
  });

  describe("ready", () => {
    it("becomes true when gameInitialized", () => {
      useGlobalStore.getState().setGameState({ gameInitialized: true });
      expect(getPublicApi().ready).toBe(true);
    });

    it("emits ready event on transition", () => {
      const listener = vi.fn<() => void>();
      getPublicApi().subscribe("ready", listener);

      useGlobalStore.getState().setGameState({ gameInitialized: true });

      expect(listener).toHaveBeenCalledOnce();
    });

    it("does not emit ready twice", () => {
      const listener = vi.fn<() => void>();
      getPublicApi().subscribe("ready", listener);

      useGlobalStore.getState().setGameState({ gameInitialized: true });
      useGlobalStore.getState().setGameState({ gameInitialized: true });

      expect(listener).toHaveBeenCalledOnce();
    });
  });

  describe("getGuilds", () => {
    it("returns undefined when no data", () => {
      expect(getPublicApi().getGuilds()).toBeUndefined();
    });

    it("returns mapped guilds", () => {
      queryClient.setQueryData(queryKeys.guilds(), [makeGuild()]);
      const result = getPublicApi().getGuilds();
      expect(result).toEqual([
        {
          id: "guild-1",
          name: "Test Guild",
          icon: "icon.png",
          vanityUrl: "test-guild",
        },
      ]);
    });

    it("returns cloned data (no shared references)", () => {
      queryClient.setQueryData(queryKeys.guilds(), [makeGuild()]);
      const a = getPublicApi().getGuilds();
      const b = getPublicApi().getGuilds();
      expect(a).not.toBe(b);
      expect(a?.[0]).not.toBe(b?.[0]);
    });
  });

  describe("getTimers", () => {
    it("returns undefined without world argument", () => {
      expect(getPublicApi().getTimers()).toBeUndefined();
    });

    it("returns undefined for unknown world", () => {
      expect(getPublicApi().getTimers({ world: "unknown" })).toBeUndefined();
    });

    it("returns mapped timers with ISO dates", () => {
      queryClient.setQueryData(queryKeys.timers("tempest"), [makeTimer()]);

      const result = getPublicApi().getTimers({
        world: "tempest",
      });

      expect(result).toHaveLength(1);
      expect(result?.[0]!.minSpawnTime).toBe("2026-01-01T12:00:00.000Z");
      expect(result?.[0]!.maxSpawnTime).toBe("2026-01-01T13:00:00.000Z");
      expect(result?.[0]!.updatedAt).toBe("2026-01-01T11:00:00.000Z");
    });

    it("returns cloned data", () => {
      queryClient.setQueryData(queryKeys.timers("tempest"), [makeTimer()]);
      const a = getPublicApi().getTimers({ world: "tempest" });
      const b = getPublicApi().getTimers({ world: "tempest" });
      expect(a).not.toBe(b);
      expect(a?.[0]).not.toBe(b?.[0]);
      expect(a?.[0]!.npc).not.toBe(b?.[0]!.npc);
      expect(a?.[0]!.member).not.toBe(b?.[0]!.member);
    });
  });

  describe("getSocketState", () => {
    it("returns current socket state", () => {
      const state = getPublicApi().getSocketState();
      expect(state).toEqual({
        connected: false,
        joined: false,
        joinedGuilds: [],
      });
    });

    it("returns cloned joinedGuilds", () => {
      useGlobalStore.getState().setSocketState({ joinedGuilds: ["g1"] });
      const a = getPublicApi().getSocketState();
      const b = getPublicApi().getSocketState();
      expect(a.joinedGuilds).not.toBe(b.joinedGuilds);
    });
  });

  describe("guilds:changed event", () => {
    it("emits when guilds data changes", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["guilds:changed"]) => void>();

      getPublicApi().subscribe("guilds:changed", listener);

      queryClient.setQueryData(queryKeys.guilds(), [makeGuild()]);

      expect(listener).toHaveBeenCalledOnce();
      expect(listener).toHaveBeenCalledWith([
        expect.objectContaining({ id: "guild-1" }),
      ]);
    });

    it("does not emit for unrelated query updates", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["guilds:changed"]) => void>();

      getPublicApi().subscribe("guilds:changed", listener);

      queryClient.setQueryData(
        getMembersControllerGetGuildMembersSummaryQueryKey({
          guildId: "guild-1",
        }),
        [],
      );

      expect(listener).not.toHaveBeenCalled();
    });

    it("deduplicates identical data", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["guilds:changed"]) => void>();

      getPublicApi().subscribe("guilds:changed", listener);

      const guilds = [makeGuild()];
      queryClient.setQueryData(queryKeys.guilds(), guilds);
      queryClient.setQueryData(queryKeys.guilds(), [...guilds]);

      expect(listener).toHaveBeenCalledOnce();
    });
  });

  describe("timers:changed event", () => {
    it("emits with world and guildId", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["timers:changed"]) => void>();

      getPublicApi().subscribe("timers:changed", listener);

      queryClient.setQueryData(queryKeys.timers("tempest"), [makeTimer()]);

      expect(listener).toHaveBeenCalledOnce();
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          world: "tempest",
          guildId: "guild-1",
        }),
      );
    });

    it("emits separately per guild", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["timers:changed"]) => void>();

      getPublicApi().subscribe("timers:changed", listener);

      queryClient.setQueryData(queryKeys.timers("tempest"), [
        makeTimer({ guildId: "guild-1" }),
        makeTimer({ guildId: "guild-2", timerKey: "timer-2" }),
      ]);

      expect(listener).toHaveBeenCalledTimes(2);
      const guildIds = listener.mock.calls.map(([event]) => event.guildId);
      expect(guildIds).toContain("guild-1");
      expect(guildIds).toContain("guild-2");
    });

    it("emits empty timers when guild removed from cache", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["timers:changed"]) => void>();

      queryClient.setQueryData(queryKeys.timers("tempest"), [
        makeTimer({ guildId: "guild-1" }),
        makeTimer({ guildId: "guild-2", timerKey: "timer-2" }),
      ]);

      getPublicApi().subscribe("timers:changed", listener);

      queryClient.setQueryData(queryKeys.timers("tempest"), [
        makeTimer({ guildId: "guild-1" }),
      ]);

      const calls = listener.mock.calls;
      const guild2Call = calls.find(([event]) => event.guildId === "guild-2");
      expect(guild2Call).toBeDefined();

      if (!guild2Call) {
        throw new Error("Expected a timers update for guild-2");
      }

      expect(guild2Call[0].timers).toEqual([]);
    });

    it("forgets timer deduplication state when a world query is removed", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["timers:changed"]) => void>();

      const queryKey = queryKeys.timers("tempest");
      getPublicApi().subscribe("timers:changed", listener);

      queryClient.setQueryData(queryKey, [makeTimer()]);
      queryClient.removeQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, [makeTimer()]);

      expect(listener).toHaveBeenCalledTimes(2);
    });
  });

  describe("socket:state-changed event", () => {
    it("emits on connected change", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["socket:state-changed"]) => void>();

      getPublicApi().subscribe("socket:state-changed", listener);

      useGlobalStore.getState().setSocketState({ connected: true });

      expect(listener).toHaveBeenCalledOnce();
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({ connected: true }),
      );
    });

    it("emits on joinedGuilds change", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["socket:state-changed"]) => void>();

      getPublicApi().subscribe("socket:state-changed", listener);

      useGlobalStore.getState().setSocketState({ joinedGuilds: ["g1", "g2"] });

      expect(listener).toHaveBeenCalledOnce();
      expect(listener.mock.calls[0]![0]!.joinedGuilds).toEqual(["g1", "g2"]);
    });
  });

  describe("unsubscribe", () => {
    it("stops receiving events after unsubscribe", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["guilds:changed"]) => void>();

      const unsub = getPublicApi().subscribe("guilds:changed", listener);

      unsub();

      queryClient.setQueryData(queryKeys.guilds(), [makeGuild()]);

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe("air tags", () => {
    const RED_MAP = { id: 7, name: "Ithan", visibility: 30, pvp: 2 };

    const NOW = 1_000_000;

    const target = (overrides: Partial<AirTagTarget>): AirTagTarget => ({
      targetId: "1",
      nickname: "Rival",
      relation: 6,
      x: 80,
      y: 60,
      lvl: 250,
      prof: "m",
      clan: { id: 5, name: "Rivals" },
      observedAt: NOW,
      ...overrides,
    });

    const report = (targets: AirTagTarget[]) => {
      airTagReceiveController.beginSubscription("request", "luvia", 7);
      airTagReceiveController.applySubscriptionAck({
        status: "accepted",
        requestId: "request",
        scopes: [
          {
            guildId: "guild-1",
            world: "luvia",
            mapId: 7,
            epochId: "epoch",
            epochStartedAt: 1,
            revision: 1,
            serverTime: NOW,
            targets,
          },
        ],
      });
    };

    beforeEach(() => {
      vi.useFakeTimers({ now: NOW });
      setTestRuntimeGame({ map: RED_MAP });
    });

    afterEach(() => {
      airTagReceiveController.clear();
      vi.useRealTimers();
    });

    it("returns the clan enemies the hero cannot see, without their character ids", () => {
      report([
        target({}),
        target({ targetId: "near", nickname: "Near", x: 3, y: 4 }),
        target({ targetId: "friend", nickname: "Friend", relation: 1 }),
      ]);

      expect(getPublicApi().getAirTags()).toEqual([
        {
          nickname: "Rival",
          lvl: 250,
          prof: "m",
          clan: { id: 5, name: "Rivals" },
          x: 80,
          y: 60,
          stasis: undefined,
          observedAt: NOW,
        },
      ]);
    });

    it("returns nothing outside full PvP maps", () => {
      setTestRuntimeGame({ map: { ...RED_MAP, pvp: 0 } });
      report([target({})]);

      expect(getPublicApi().getAirTags()).toEqual([]);
    });

    it("emits air-tags:changed when reports change, until unsubscribed", () => {
      const listener = vi.fn<() => void>();

      const unsubscribe = getPublicApi().subscribe(
        "air-tags:changed",
        listener,
      );

      report([target({})]);
      expect(listener).toHaveBeenCalled();

      unsubscribe();
      listener.mockClear();
      airTagReceiveController.clear();
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe("isolation", () => {
    it("does not expose internal objects", () => {
      const api = getPublicApi();
      const keys = Object.keys(api);
      expect(keys).not.toContain("queryClient");
      expect(keys).not.toContain("socket");
      expect(keys).not.toContain("emitter");
      expect(keys).not.toContain("store");
    });
  });
});
