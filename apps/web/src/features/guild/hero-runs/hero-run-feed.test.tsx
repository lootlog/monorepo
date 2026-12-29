// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  getGetHeroRunHistoryQueryKey,
  getGetHeroSpotVisitsQueryKey,
  getGetWorldsByGuildIdQueryKey,
  useGetHeroRunHistory,
  useGetHeroRuns,
  type HeroRunResponseDto,
  type WorldMapSnapshot,
  type TimerResponseDto,
  type HeroSpotVisitDto,
} from "@lootlog/client/main";
import { Capability } from "@lootlog/schema/permissions";
import { configureApiClients } from "@lootlog/client/transport";
import { createElement, type PropsWithChildren } from "react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { useGuildRecordSocket } from "@/hooks/utils/use-guild-record-socket";
import {
  createTestAccessPolicy,
  createTestGateway,
} from "@/lib/testing/gateway";
import { createMemberDirectoryTestWrapper } from "@/lib/testing/member-directory";
import translations from "@/i18n/translations/hero-runs.json";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { projectHeroRunBoard } from "./hero-run-board";
import { HeroRunRow } from "./hero-run-row";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import { createOrganizationTestWrapper } from "@/lib/testing/router";
import { storeGuildWorld } from "@/hooks/context/use-guild-world";
import { HeroRunsNow } from "./hero-runs-now";
import { HeroSpotVisits } from "./hero-spot-visits";
import { HERO_RUN_FEED } from "./hero-run-feed";
import { useGuildHeroRunHistory } from "./use-guild-hero-runs";

const run: HeroRunResponseDto = {
  id: 3,
  revision: 1,
  guildId: "one",
  world: "tempest",
  hero: { key: "zoons", name: "Zoons", lvl: 230 },
  maps: [{ mapId: 1, name: "Ithan", visitedAt: null, visitedById: null }],
  members: [
    {
      member: {
        memberId: 1,
        userId: "user-1",
        displayName: "smj",
        avatarUrl: null,
      },
      leftAt: null,
    },
  ],
  startedAt: "2026-12-21T10:00:00.000Z",
  lastActivityAt: "2026-12-21T10:00:00.000Z",
  endedAt: null,
  outcome: null,
  foundById: null,
  scored: false,
};

const finished: HeroRunResponseDto = {
  ...run,
  revision: 2,
  endedAt: "2026-12-21T10:05:00.000Z",
  outcome: "EMPTY",
  scored: true,
};

const visit: HeroSpotVisitDto = {
  heroName: run.hero.name,
  heroLvl: run.hero.lvl,
  world: run.world,
  mapId: 1,
  mapName: "Ithan",
  x: 5,
  y: 8,
  visitedAt: run.startedAt,
  member: {
    memberId: 1,
    userId: "user-1",
    displayName: "smj",
    avatarUrl: null,
  },
};

afterEach(cleanup);

const timer: TimerResponseDto = {
  guildId: run.guildId,
  world: run.world,
  npcId: 1,
  timerKey: "zoons",
  wasReset: false,
  updatedAt: "2026-12-21T09:00:00.000Z",
  minSpawnTime: "2026-12-21T12:00:00.000Z",
  maxSpawnTime: "2026-12-21T14:00:00.000Z",
  npc: {
    id: 1,
    templateId: null,
    name: "Zoons",
    prof: "w",
    location: "Ithan",
    wt: "1",
    lvl: 230,
    type: "HERO",
    icon: null,
    margonemType: "1",
  },
};

const mount = () => {
  const gateway = createTestGateway();
  gateway.request.mockResolvedValue(undefined);

  const responses: Record<"board" | "history", HeroRunResponseDto[]> = {
    board: [run],
    history: [],
  };

  let gate: Promise<void> | undefined;

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  onTestFinished(() => client.clear());
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input, init) => {
          const request = new Request(input, init);
          const { pathname, search } = new URL(request.url);
          await gate;

          if (request.method !== "GET")
            return new Response(null, { status: 405 });

          switch (pathname + search) {
            case "/guilds/alias/hero-runs?world=tempest":
              return Response.json(responses.board);
            case "/guilds/alias/hero-runs/history?world=tempest":
              return Response.json(responses.history);
            case "/guilds/alias/hero-runs?world=luvia":
              return Response.json([
                {
                  ...run,
                  id: 4,
                  world: "luvia",
                  hero: { name: "Kozug", key: "kozug", lvl: 50 },
                  members: [],
                },
              ]);
            case "/guilds/alias/hero-runs/spot-visits?world=tempest":
              return Response.json([visit]);
            case "/guilds/alias/timers?world=tempest":
              return Response.json([timer]);
            case "/guilds/alias/timers?world=luvia":
            case "/guilds/alias/hero-sightings?world=tempest":
            case "/guilds/alias/hero-sightings?world=luvia":
            case "/guilds/alias/members/references?includeInactive=true":
              return Response.json([]);
            default:
              return new Response(null, { status: 404 });
          }
        },
      },
    }),
  );

  const { result } = renderHook(
    () => {
      useGuildRecordSocket({
        feed: HERO_RUN_FEED,
        socket: gateway.socket,
        guilds: [{ id: "one", vanityUrl: "alias" }],
      });

      const path = { guildId: "alias" };
      const params = { world: "tempest" };

      return {
        board: useGetHeroRuns(path, params).data,
        history: useGetHeroRunHistory(path, params).data,
      };
    },
    {
      wrapper: ({ children }: PropsWithChildren) =>
        createElement(QueryClientProvider, { client }, children),
    },
  );

  return {
    result,
    client,
    gateway,
    responses,
    holdRequests: () => {
      gate = new Promise(() => undefined);
    },
  };
};

it("shows passive visits separately and moves an early start from running to recent on the alias board", async () => {
  vi.setSystemTime(new Date("2026-12-21T10:06:00.000Z"));
  onTestFinished(() => {
    vi.useRealTimers();
    storeGuildWorld("alias", null);
  });
  storeGuildWorld("alias", "tempest");
  await initializeTestTranslations({
    "heroRuns.progress": translations.progress,
    "heroRuns.runners": translations.runners,
    "heroRuns.groups.running": translations.groups.running,
    "heroRuns.groups.waiting": translations.groups.waiting,
    "heroRuns.groups.recent": translations.groups.recent,
  });
  const { result, client, gateway, responses } = mount();
  responses.board = [];
  client.setQueryData([...sessionQueryOptions.queryKey], {
    data: { user: { id: "user-2" } },
  });
  client.setQueryData(["/preferences", { domains: "timers,appearance" }], {
    domains: {},
  });
  const Wrapper = await createOrganizationTestWrapper("/alias");

  const { rerender } = render(
    <HeroSpotVisits search="" onClear={() => undefined} />,
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>
          <Wrapper>{children}</Wrapper>
        </QueryClientProvider>
      ),
    },
  );

  expect(await screen.findByText("(5, 8)")).toBeTruthy();
  expect(screen.getByText("smj")).toBeTruthy();
  expect(screen.queryByRole("list", { name: translations.runners })).toBeNull();

  rerender(<HeroRunsNow search="" onClear={() => undefined} />);
  const waiting = await screen.findByRole("region", { name: /Do sprawdzenia/ });
  expect(within(waiting).getByRole("heading", { name: /Zoons/ })).toBeTruthy();
  expect(screen.queryByText("smj")).toBeNull();
  expect(result.current.board).toEqual([]);

  act(() =>
    gateway.deliver({
      v: 1,
      type: "hero-run.updated",
      data: { organizationId: "one", payload: run },
    }),
  );

  const running = await screen.findByRole("region", {
    name: /Trwające poszukiwania/,
  });

  expect(within(running).getByText("smj")).toBeTruthy();
  expect(within(running).getByText("Mapy 0/1")).toBeTruthy();
  responses.history = [finished];

  act(() =>
    gateway.deliver({
      v: 1,
      type: "hero-run.updated",
      data: { organizationId: "one", payload: finished },
    }),
  );

  await waitFor(() =>
    expect(result.current).toEqual({ board: [finished], history: [finished] }),
  );
  expect(
    within(
      await screen.findByRole("region", { name: /Ostatnie wyniki/ }),
    ).getByRole("heading", { name: /Zoons/ }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("region", { name: /Trwające poszukiwania/ }),
  ).toBeNull();
  act(() => storeGuildWorld("alias", "luvia"));
  expect(await screen.findByRole("heading", { name: /Kozug/ })).toBeTruthy();
  expect(screen.queryByText("Zoons")).toBeNull();
  expect(screen.queryByText("smj")).toBeNull();
});

it("recovers a missed final map and history entry when reconnecting with unchanged access", async () => {
  const { result, gateway, responses } = mount();

  const join = (connectionId: string) =>
    act(() =>
      gateway.deliver({
        v: 1,
        type: "session.joined",
        data: {
          connectionId,
          organizationIds: ["one"],
          subscriptionScopes: [],
          accessPolicy: createTestAccessPolicy(
            ["one"],
            [Capability.LOOTLOG_HERO_SIGHTINGS_READ],
          ),
        },
      }),
    );

  const maps = Array.from({ length: 32 }, (_, i) => ({
    mapId: i + 1,
    name: "Map " + (i + 1),
    visitedAt: i === 31 ? null : run.startedAt,
    visitedById: i === 31 ? null : 1,
  }));

  const inProgress = { ...run, maps };
  responses.board = [inProgress];
  join("before");
  await waitFor(() =>
    expect(result.current).toEqual({ board: [inProgress], history: [] }),
  );

  const completed = {
    ...finished,
    maps: maps.map((map) => ({
      ...map,
      visitedAt: map.visitedAt ?? finished.endedAt,
      visitedById: map.visitedById ?? 2,
    })),
    members: [
      ...run.members,
      {
        member: {
          ...visit.member,
          memberId: 2,
          userId: "user-2",
          displayName: "Kora",
        },
        leftAt: null,
      },
    ],
  };

  responses.history = [completed];
  responses.board = [completed];
  join("after");
  await waitFor(() =>
    expect(result.current).toEqual({
      board: [completed],
      history: [completed],
    }),
  );
});

it("drops runs from the screen when access changes, before the API answers again", async () => {
  const { result, gateway, holdRequests } = mount();
  await waitFor(() => expect(result.current.board).toEqual([run]));
  holdRequests();

  act(() =>
    gateway.deliver({
      v: 1,
      type: "permissions.updated",
      data: {
        changes: [],
        organizationIds: ["one"],
        subscriptionScopes: [],
        accessPolicy: createTestAccessPolicy(["one"]),
      },
    }),
  );

  await waitFor(() =>
    expect(result.current).toEqual({ board: undefined, history: undefined }),
  );
});

it("purges cached spawn visits under the guild alias when only location access is lost", async () => {
  const { result, client, gateway } = mount();

  const update = (permissions: Capability[]) =>
    act(() =>
      gateway.deliver({
        v: 1,
        type: "permissions.updated",
        data: {
          changes: [],
          organizationIds: ["one"],
          subscriptionScopes: [],
          accessPolicy: createTestAccessPolicy(["one"], permissions),
        },
      }),
    );

  const retained = [
    Capability.LOOTLOG_HERO_SIGHTINGS_READ,
    Capability.LOOTLOG_ONLINE_PLAYERS_READ,
  ];

  update([...retained, Capability.LOOTLOG_PRESENCE_LOCATION_READ]);
  await waitFor(() => expect(result.current.board).toEqual([run]));

  const visits = getGetHeroSpotVisitsQueryKey(
    { guildId: "alias" },
    { world: "tempest" },
  );

  client.setQueryData(visits, [visit]);

  update(retained);
  expect(client.getQueryData(visits)).toBeUndefined();
});

it("keeps the maps checked by a departed runner accessible after an interruption", async () => {
  await initializeTestTranslations({
    "heroRuns.checked": translations.checked,
    "heroRuns.left": translations.left,
  });

  const requests: string[] = [];
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input, init) => {
          const { pathname, searchParams } = new URL(
            new Request(input, init).url,
          );

          requests.push(pathname);

          if (
            pathname !== "/maps/world" ||
            searchParams.get("npcName") !== "Zoons"
          )
            return new Response(null, { status: 404 });

          const map = {
            file: "map.png",
            width: 64,
            height: 64,
            gateways: [],
            revision: "1",
          };

          return Response.json([
            {
              ...map,
              mapId: 2,
              name: "Torneg",
              spawns: [
                { lvl: 230, kind: "HERO", name: "Other", pos: [[4, 9]] },
                { lvl: 230, kind: "HERO", name: "Zoons", pos: [[18, 30]] },
              ],
            },
            {
              ...map,
              mapId: 1,
              name: "Ithan",
              spawns: [
                { lvl: 230, kind: "TITAN", name: "Zoons", pos: [[5, 6]] },
                {
                  lvl: 230,
                  kind: "HERO",
                  name: "Zoons",
                  pos: [
                    [0, 7],
                    [14, 33],
                  ],
                },
              ],
            },
          ] satisfies WorldMapSnapshot[]);
        },
      },
    }),
  );

  const interrupted: HeroRunResponseDto = {
    ...finished,
    outcome: "INTERRUPTED",
    scored: false,
    maps: [
      ...run.maps,
      { mapId: 2, name: "Torneg", visitedAt: run.startedAt, visitedById: 1 },
    ],
    members: [
      ...run.members.map((participant) => ({
        ...participant,
        leftAt: finished.endedAt,
      })),
      {
        member: {
          memberId: 2,
          userId: "user-2",
          displayName: "Kora",
          avatarUrl: null,
        },
        leftAt: null,
      },
    ],
  };

  const groups = projectHeroRunBoard({
    userId: "user-2",
    now: Date.parse(run.startedAt) + 2 * 86400000,
    runs: [interrupted],
    timers: [],
    sightings: [],
  });

  expect(groups.paused?.map((row) => row.hero.key)).toEqual([run.hero.key]);

  render(
    <HeroRunRow
      hero={run.hero}
      world={run.world}
      showWorld={false}
      status="interrupted"
      run={interrupted}
      now={Date.parse(finished.endedAt ?? run.lastActivityAt)}
    />,
    { wrapper: await createMemberDirectoryTestWrapper([]) },
  );
  const trigger = await screen.findByRole("button", { name: /Zoons/ });

  expect(requests).toEqual([]);
  fireEvent.click(trigger);

  const checked = within(screen.getByRole("list", { name: /Sprawdzone/ }));

  expect(checked.getByText("Torneg")).toBeTruthy();
  expect(checked.getByText("smj")).toBeTruthy();
  expect(checked.getByRole("time").getAttribute("datetime")).toBe(
    run.startedAt,
  );
  expect(checked.queryByText("Ithan")).toBeNull();

  const remaining = within(
    screen.getByRole("list", { name: /Do sprawdzenia/ }),
  );

  expect(remaining.getByText("Ithan")).toBeTruthy();
  expect(await remaining.findByText("(0, 7)")).toBeTruthy();
  expect(remaining.getByText("(14, 33)")).toBeTruthy();
  expect(checked.getByText("(18, 30)")).toBeTruthy();
  expect(remaining.queryByText("(5, 6)")).toBeNull();
  expect(checked.queryByText("(4, 9)")).toBeNull();
  expect(requests).toEqual(["/maps/world"]);
});

it("keeps the most recently finished run when combining 50 entries across worlds", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  onTestFinished(() => client.clear());
  const path = { guildId: "alias" };
  const Wrapper = await createOrganizationTestWrapper("/alias");
  client.setQueryData(getGetWorldsByGuildIdQueryKey(path), [
    "luvia",
    "tempest",
  ]);
  client.setQueryData(
    getGetHeroRunHistoryQueryKey(path, { world: "luvia" }),
    Array.from({ length: 50 }, (_, i) => ({
      ...finished,
      id: 54 - i,
      world: "luvia",
      endedAt: "2026-12-21T10:04:00.000Z",
    })),
  );
  client.setQueryData(
    getGetHeroRunHistoryQueryKey(path, { world: "tempest" }),
    [finished],
  );

  const { result } = renderHook(useGuildHeroRunHistory, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <Wrapper>{children}</Wrapper>
      </QueryClientProvider>
    ),
  });

  expect(result.current.data).toHaveLength(50);
  expect(result.current.data?.[0]?.id).toBe(finished.id);
  expect(result.current.data?.[1]?.id).toBe(54);
});

it("removes a resumed search from history and ignores delayed updates after a later interruption", async () => {
  const { result, gateway, responses } = mount();

  const interrupted: HeroRunResponseDto = {
    ...finished,
    outcome: "INTERRUPTED",
    scored: false,
  };

  responses.history = [interrupted];
  responses.board = [interrupted];
  await waitFor(() => expect(result.current.history).toEqual([interrupted]));

  const deliver = (payload: HeroRunResponseDto) =>
    act(() =>
      gateway.deliver({
        v: 1,
        type: "hero-run.updated",
        data: { organizationId: "one", payload },
      }),
    );

  const resumed = { ...run, revision: 3 };
  responses.history = [];
  deliver(resumed);
  await waitFor(() =>
    expect(result.current).toEqual({ board: [resumed], history: [] }),
  );
  const stopped = { ...interrupted, revision: 4 };
  responses.history = [stopped];
  deliver(stopped);
  await waitFor(() => expect(result.current.history).toEqual([stopped]));
  deliver(resumed);
  expect(result.current).toEqual({ board: [stopped], history: [stopped] });
});
