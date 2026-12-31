// @vitest-environment happy-dom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
  type QueryKey,
} from "@tanstack/react-query";
import {
  getGetHeroTimersQueryKey,
  getGetRecentTimerHistoryQueryKey,
  getGetTimerHistoryQueryKey,
  getGetTimersQueryKey,
  type TimerHistoryResponseDto,
  type TimerResponseDto,
  useGetTimers,
} from "@lootlog/client/main";
import type { TimerUpdated } from "@lootlog/protocol/realtime/organization-events";
import { createAccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { configureApiClients } from "@lootlog/client/transport";
import { RealtimeClient } from "@lootlog/client/realtime";
import { createElement, type PropsWithChildren } from "react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import {
  createTestAccessPolicy,
  createTestGateway,
} from "@/lib/testing/gateway";
import { useTimersSocket } from "./use-timers-socket";

const timer = {
  guildId: "one",
  world: "tempest",
  timerKey: "npc:1",
  npcId: 1,
  minSpawnTime: "2099-01-01T00:00:00.000Z",
  maxSpawnTime: "2099-01-01T01:00:00.000Z",
  updatedAt: "2026-09-18T00:00:00.000Z",
  wasReset: false,
  npc: {
    id: 1,
    templateId: null,
    name: "NPC",
    prof: "w",
    lvl: 100,
    type: "ELITE2",
    location: "Map",
    wt: "20",
    icon: null,
    margonemType: "npc",
  },
  deletedAt: null,
  entranceClosesAt: null,
} satisfies TimerUpdated & TimerResponseDto;

const guilds = [
  { id: "one", vanityUrl: "alias" },
  { id: "two", vanityUrl: "second" },
];

const key = getGetTimersQueryKey({ guildId: "alias" }, { world: "tempest" });

const recentHistory = (guildId: string, world = timer.world) =>
  getGetRecentTimerHistoryQueryKey({ guildId, world, limit: 20 });

const timerHistory = (guildId: string, timerIdentifier = timer.timerKey) =>
  getGetTimerHistoryQueryKey(
    { guildId, timerIdentifier: encodeURIComponent(timerIdentifier) },
    { world: timer.world, limit: 20 },
  );

const createdEntry: TimerHistoryResponseDto = {
  id: 1,
  guildId: timer.guildId,
  guildName: "One",
  world: timer.world,
  timerKey: timer.timerKey,
  npcId: timer.npcId,
  npc: timer.npc,
  action: "CREATE",
  member: {
    id: 1,
    userId: "user-1",
    guildId: timer.guildId,
    type: "USER",
    name: "Member",
    active: true,
    roles: [],
    updatedAt: timer.updatedAt,
  },
  minSpawnTime: timer.minSpawnTime,
  maxSpawnTime: timer.maxSpawnTime,
  canRestore: false,
  createdAt: timer.updatedAt,
};

const beforeDelete = [createdEntry];

const afterDelete: TimerHistoryResponseDto[] = [
  { ...createdEntry, id: 2, action: "DELETE", canRestore: true },
  createdEntry,
];

const openHistory = (
  client: QueryClient,
  queryKey: QueryKey,
  queryFn: () => Promise<typeof beforeDelete> = async () => afterDelete,
) => {
  client.setQueryData(queryKey, beforeDelete);
  const observer = new QueryObserver(client, { queryKey, queryFn });
  onTestFinished(observer.subscribe(() => {}));
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mount = (fetchTimers = vi.fn(async () => Response.json([timer]))) => {
  const gateway = createTestGateway();
  gateway.request.mockResolvedValue(undefined);

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  onTestFinished(() => client.clear());
  onTestFinished(
    configureApiClients({
      main: { baseUrl: "https://api.test", fetch: fetchTimers },
    }),
  );

  const hook = renderHook(
    () => {
      useTimersSocket({ socket: gateway.socket, guilds });

      return useGetTimers({ guildId: "alias" }, { world: "tempest" });
    },
    {
      wrapper: ({ children }: PropsWithChildren) =>
        createElement(QueryClientProvider, { client }, children),
    },
  );

  return { ...hook, gateway, client, fetchTimers };
};

it("patches timers without refetching the list and refreshes only matching histories", async () => {
  const { result, gateway, fetchTimers, client } = mount();
  await waitFor(() => expect(result.current.data).toEqual([timer]));

  const inactive = getGetTimersQueryKey(
    { guildId: "one" },
    { world: "tempest" },
  );

  client.setQueryData(inactive, [timer]);

  const deliver = (payload: TimerUpdated) =>
    gateway.deliver({
      v: 1,
      type: "timer.created",
      data: { organizationId: payload.guildId, payload },
    });

  const reset = { ...timer, wasReset: true };
  const added = { ...timer, timerKey: "npc:2", npcId: 2 };
  const closed = timerHistory("one", added.timerKey);
  client.setQueryData(closed, []);
  act(() => {
    deliver({ ...timer, world: "other" });
    deliver({ ...timer, guildId: "two" });
    deliver(reset);
    deliver(added);
  });
  await waitFor(() => expect(result.current.data).toEqual([reset, added]));
  expect(client.getQueryData(inactive)).toEqual([reset, added]);

  const matching = [recentHistory("alias"), timerHistory("alias")];

  const unrelated = [
    recentHistory("second"),
    recentHistory("alias", "other"),
    timerHistory("alias", added.timerKey),
  ];

  for (const history of [...matching, ...unrelated])
    openHistory(client, history);

  act(() =>
    gateway.deliver({
      v: 1,
      type: "timer.deleted",
      data: {
        organizationId: "one",
        payload: {
          guildId: "one",
          world: "tempest",
          timerKey: "npc:1",
          npcId: 1,
          routing: { tier: "base" },
        },
      },
    }),
  );
  await waitFor(() => expect(result.current.data).toEqual([added]));
  expect(client.getQueryData(inactive)).toEqual([added]);

  for (const history of matching)
    expect(client.getQueryData(history)).toEqual(afterDelete);

  for (const history of unrelated)
    expect(client.getQueryData(history)).toEqual(beforeDelete);
  expect(client.getQueryState(closed)?.isInvalidated).toBe(true);
  expect(fetchTimers).toHaveBeenCalledOnce();
});

it("reconciles an event racing the initial snapshot and rejects its late response", async () => {
  let resolveOld: (response: Response) => void = () => undefined;

  const old = new Promise<Response>((resolve) => {
    resolveOld = resolve;
  });

  const updated = { ...timer, wasReset: true };

  const fetchTimers = vi
    .fn<() => Promise<Response>>()
    .mockReturnValueOnce(old)
    .mockResolvedValue(Response.json([updated]));

  const { result, gateway } = mount(fetchTimers);
  await waitFor(() => expect(fetchTimers).toHaveBeenCalledOnce());
  act(() =>
    gateway.deliver({
      v: 1,
      type: "timer.created",
      data: { organizationId: "one", payload: updated },
    }),
  );
  await waitFor(() => expect(result.current.data).toEqual([updated]));
  await act(async () => {
    resolveOld(Response.json([timer]));
  });
  expect(result.current.data).toEqual([updated]);
  expect(fetchTimers).toHaveBeenCalledTimes(2);
});

it.each([
  { joins: 1, requests: 1, data: [timer] },
  { joins: 2, requests: 2, data: [] },
])(
  "refetches only after a rejoin to recover missed events ($joins joins)",
  async ({ joins, requests, data }) => {
    vi.spyOn(RealtimeClient.prototype, "connect").mockReturnValue(undefined);

    const fetchTimers = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(Response.json([timer]))
      .mockResolvedValue(Response.json([]));

    const { result, gateway, client } = mount(fetchTimers);
    await waitFor(() => expect(result.current.data).toEqual([timer]));
    openHistory(client, recentHistory("alias"));
    const joined = vi.fn();
    gateway.socket.on("join", joined);
    gateway.socket.connect();

    const accessPolicy = createAccessPolicySnapshot(
      guilds.map((guild) => ({
        guild: { id: guild.id, ownerId: "owner" },
        roles: [
          {
            permissions: [Capability.LOOTLOG_TIMERS_READ],
            lvlRangeFrom: 0,
            lvlRangeTo: 500,
          },
        ],
      })),
      "member",
    );

    act(() => {
      for (let join = 0; join < joins; join++)
        gateway.deliver({
          v: 1,
          type: "session.joined",
          data: {
            connectionId: `connection-${join}`,
            organizationIds: guilds.map((guild) => guild.id),
            subscriptionScopes: [],
            accessPolicy,
          },
        });
    });
    await waitFor(() => expect(joined).toHaveBeenCalledTimes(joins));
    await waitFor(() => expect(result.current.data).toEqual(data));
    expect(client.getQueryData(recentHistory("alias"))).toEqual(
      joins === 1 ? beforeDelete : afterDelete,
    );
    expect(client.isFetching()).toBe(0);
    expect(fetchTimers).toHaveBeenCalledTimes(requests);
  },
);

it("clears restricted cached worlds and aliases and rejects an old in-flight response", async () => {
  let resolveOld: (response: Response) => void = () => undefined;

  const old = new Promise<Response>((resolve) => {
    resolveOld = resolve;
  });

  const fetchTimers = vi
    .fn<() => Promise<Response>>()
    .mockResolvedValueOnce(Response.json([timer]))
    .mockReturnValueOnce(old)
    .mockResolvedValue(new Response(null, { status: 403 }));

  const { result, gateway, client } = mount(fetchTimers);
  await waitFor(() => expect(result.current.data).toEqual([timer]));

  const otherWorld = getGetTimersQueryKey(
    { guildId: "alias" },
    { world: "other" },
  );

  const canonical = getGetTimersQueryKey(
    { guildId: "one" },
    { world: "tempest" },
  );

  client.setQueryData(otherWorld, [timer]);
  client.setQueryData(canonical, [timer]);
  const history = timerHistory("alias");
  openHistory(
    client,
    history,
    vi
      .fn()
      .mockReturnValueOnce(old.then(() => afterDelete))
      .mockResolvedValue([]),
  );
  void client.invalidateQueries({ queryKey: history });
  void client.invalidateQueries({ queryKey: key });
  await waitFor(() => expect(fetchTimers).toHaveBeenCalledTimes(2));
  act(() =>
    gateway.deliver({
      v: 1,
      type: "permissions.updated",
      data: {
        changes: [],
        organizationIds: ["one"],
        subscriptionScopes: [],
        accessPolicy: createTestAccessPolicy(
          ["one"],
          [Capability.LOOTLOG_TIMERS_READ],
        ),
      },
    }),
  );
  expect(client.getQueryData(history) ?? []).toEqual([]);
  await waitFor(() => expect(result.current.data).toEqual([]));
  expect(client.getQueryData(otherWorld)).toBeUndefined();
  expect(client.getQueryData(canonical)).toBeUndefined();
  await act(async () => {
    resolveOld(Response.json([timer]));
  });
  expect(result.current.data).toEqual([]);
  expect(client.getQueryData(history)).toEqual([]);
});

it("refetches malformed view data instead of caching an invalid timestamp", async () => {
  const { result, gateway, fetchTimers } = mount();
  await waitFor(() => expect(result.current.data).toEqual([timer]));

  act(() =>
    gateway.deliver({
      v: 1,
      type: "timer.created",
      data: {
        organizationId: "one",
        payload: { ...timer, maxSpawnTime: "invalid" },
      },
    }),
  );
  await waitFor(() => expect(fetchTimers).toHaveBeenCalledTimes(2));
  expect(result.current.data).toEqual([timer]);
});

it("clears a restricted inactive organization's alias without disturbing the open organization", async () => {
  const { result, gateway, fetchTimers, client } = mount();
  await waitFor(() => expect(result.current.data).toEqual([timer]));

  const policy = (secondLevel: number) =>
    createAccessPolicySnapshot(
      guilds.map((guild) => ({
        guild: { id: guild.id, ownerId: "owner" },
        roles: [
          {
            permissions: [Capability.LOOTLOG_TIMERS_READ],
            lvlRangeFrom: 0,
            lvlRangeTo: guild.id === "two" ? secondLevel : 300,
          },
        ],
      })),
      "member",
    );

  act(() =>
    gateway.deliver({
      v: 1,
      type: "session.joined",
      data: {
        connectionId: "joined",
        organizationIds: ["one", "two"],
        subscriptionScopes: [],
        accessPolicy: policy(300),
      },
    }),
  );
  await waitFor(() => expect(fetchTimers).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(result.current.data).toEqual([timer]));

  const secondKey = getGetTimersQueryKey(
    { guildId: "second" },
    { world: "tempest" },
  );

  client.setQueryData(secondKey, [{ ...timer, guildId: "two" }]);

  const heroes = getGetHeroTimersQueryKey(
    { guildId: "second" },
    { world: timer.world },
  );

  client.setQueryData(heroes, [
    { ...timer, guildId: "two", npc: { ...timer.npc, type: "HERO" } },
  ]);
  const restricted = [recentHistory("second"), timerHistory("two")];

  for (const history of restricted) client.setQueryData(history, beforeDelete);
  openHistory(client, recentHistory("alias"));

  act(() =>
    gateway.deliver({
      v: 1,
      type: "permissions.updated",
      data: {
        changes: [],
        organizationIds: ["one", "two"],
        subscriptionScopes: [],
        accessPolicy: policy(50),
      },
    }),
  );
  expect(client.getQueryData(secondKey)).toBeUndefined();
  expect(client.getQueryData(heroes)).toBeUndefined();

  for (const history of restricted)
    expect(client.getQueryData(history)).toBeUndefined();
  expect(client.getQueryData(recentHistory("alias"))).toEqual(beforeDelete);
  expect(result.current.data).toEqual([timer]);
  expect(fetchTimers).toHaveBeenCalledTimes(2);

  client.setQueryData(secondKey, []);
  const hidden = { ...timer, guildId: "two" };

  const visible = {
    ...hidden,
    timerKey: "npc:2",
    npc: { ...timer.npc, lvl: 30 },
  };

  act(() => {
    for (const payload of [hidden, visible])
      gateway.deliver({
        v: 1,
        type: "timer.created",
        data: { organizationId: "two", payload },
      });
  });
  expect(client.getQueryData(secondKey)).toEqual([visible]);
});
