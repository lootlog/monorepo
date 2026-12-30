import { reportAirTags } from "@/features/air-tags/air-tag-test";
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
  getGetGuildMembersSummaryQueryKey,
  type UserCurrentGuildResponseDto,
} from "@lootlog/client/main";

import type { Timer } from "@/api/timers.api";
import type { ApiEventMap } from "@lootlog/game-client-api";

const makeGuild = (
  overrides?: Partial<UserCurrentGuildResponseDto>,
): UserCurrentGuildResponseDto => {
  const guild: UserCurrentGuildResponseDto = {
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
    it("registers the frozen v2 API without private handles and removes it on teardown", () => {
      const api = getPublicApi();
      expect(api.apiVersion).toBe(2);
      expect(Object.isFrozen(api)).toBe(true);

      for (const key of ["queryClient", "socket", "emitter", "store"]) {
        expect(api).not.toHaveProperty(key);
      }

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

  it("notifies listeners exactly once as the API becomes ready", () => {
    const api = getPublicApi();
    const listener = vi.fn<() => void>();
    api.subscribe("ready", listener);

    expect(api.ready).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    useGlobalStore.getState().setGameState({ gameInitialized: true });
    expect(api.ready).toBe(true);
    expect(listener).toHaveBeenCalledOnce();

    useGlobalStore.getState().setGameState({ gameInitialized: true });
    expect(listener).toHaveBeenCalledOnce();
  });

  it("returns isolated public guild snapshots once the cache is loaded", () => {
    const api = getPublicApi();
    expect(api.getGuilds()).toBeUndefined();
    queryClient.setQueryData(queryKeys.guilds(), [makeGuild()]);
    const guilds = api.getGuilds();

    if (!guilds?.[0]) throw new Error("Missing public guild");

    guilds[0].name = "Edited";
    guilds.pop();
    expect(api.getGuilds()).toEqual([
      {
        id: "guild-1",
        name: "Test Guild",
        icon: "icon.png",
        vanityUrl: "test-guild",
      },
    ]);
  });

  it("isolates timer snapshots by world and exposes UTC timestamps", () => {
    const api = getPublicApi();
    const scope = { world: "tempest" };
    queryClient.setQueryData(queryKeys.timers(scope.world), [
      makeTimer({ minSpawnTime: "2026-01-01T13:00:00+01:00" }),
    ]);

    expect(api.getTimers()).toBeUndefined();
    expect(api.getTimers({ world: "unknown" })).toBeUndefined();
    const timers = api.getTimers(scope);

    if (!timers?.[0]) throw new Error("Missing public timer");

    timers[0].npc.name = "Edited";
    timers[0].member.name = "Edited";
    timers[0].timerKey = "edited";
    timers.pop();
    expect(api.getTimers(scope)).toMatchObject([
      {
        timerKey: "timer-1",
        npc: { name: "Dragon" },
        member: { name: "Tester" },
        minSpawnTime: "2026-01-01T12:00:00.000Z",
        maxSpawnTime: "2026-01-01T13:00:00.000Z",
        updatedAt: "2026-01-01T11:00:00.000Z",
      },
    ]);
  });

  it("keeps edits to a public socket snapshot out of live membership", () => {
    const api = getPublicApi();
    expect(api.getSocketState()).toEqual({
      connected: false,
      joined: false,
      joinedGuilds: [],
    });

    useGlobalStore.getState().setSocketState({ joinedGuilds: ["g1"] });
    api.getSocketState().joinedGuilds.push("other");
    expect(api.getSocketState().joinedGuilds).toEqual(["g1"]);
  });

  it("only emits guild changes for a new guild snapshot", () => {
    const listener = vi.fn<(payload: ApiEventMap["guilds:changed"]) => void>();
    getPublicApi().subscribe("guilds:changed", listener);

    queryClient.setQueryData(
      getGetGuildMembersSummaryQueryKey({ guildId: "guild-1" }),
      [],
    );
    expect(listener).not.toHaveBeenCalled();

    queryClient.setQueryData(queryKeys.guilds(), [makeGuild()]);
    expect(listener).toHaveBeenCalledWith([
      expect.objectContaining({ id: "guild-1" }),
    ]);
    queryClient.setQueryData(queryKeys.guilds(), [makeGuild()]);
    expect(listener).toHaveBeenCalledOnce();
  });

  describe("timers:changed event", () => {
    it("delivers only each guild's own timers for the world", () => {
      const listener =
        vi.fn<(payload: ApiEventMap["timers:changed"]) => void>();

      getPublicApi().subscribe("timers:changed", listener);
      queryClient.setQueryData(queryKeys.timers("tempest"), [
        makeTimer(),
        makeTimer({ guildId: "guild-2", timerKey: "timer-2" }),
      ]);

      expect(listener).toHaveBeenCalledTimes(2);

      for (const [guildId, timerKey] of [
        ["guild-1", "timer-1"],
        ["guild-2", "timer-2"],
      ]) {
        expect(listener).toHaveBeenCalledWith({
          world: "tempest",
          guildId,
          timers: [expect.objectContaining({ guildId, timerKey })],
        });
      }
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

      expect(listener).toHaveBeenCalledOnce();
      expect(listener).toHaveBeenCalledWith({
        world: "tempest",
        guildId: "guild-2",
        timers: [],
      });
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

  it("publishes socket connection and subsequent membership changes", () => {
    const listener =
      vi.fn<(payload: ApiEventMap["socket:state-changed"]) => void>();

    getPublicApi().subscribe("socket:state-changed", listener);

    useGlobalStore.getState().setSocketState({ connected: true });
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ connected: true }),
    );

    useGlobalStore.getState().setSocketState({ joinedGuilds: ["g1", "g2"] });
    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith(
      expect.objectContaining({
        joinedGuilds: ["g1", "g2"],
      }),
    );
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

    beforeEach(() => {
      vi.useFakeTimers({ now: NOW });
      setTestRuntimeGame({ map: RED_MAP });
    });

    afterEach(() => {
      airTagReceiveController.clear();
      vi.useRealTimers();
    });

    it("returns the clan enemies the hero cannot see, without their character ids", () => {
      reportAirTags([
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
      reportAirTags([target({})]);

      expect(getPublicApi().getAirTags()).toEqual([]);
    });

    it("emits air-tags:changed when reports change, until unsubscribed", () => {
      const listener = vi.fn<() => void>();

      const unsubscribe = getPublicApi().subscribe(
        "air-tags:changed",
        listener,
      );

      reportAirTags([target({})]);
      expect(listener).toHaveBeenCalled();

      unsubscribe();
      listener.mockClear();
      airTagReceiveController.clear();
      expect(listener).not.toHaveBeenCalled();
    });
  });
});
