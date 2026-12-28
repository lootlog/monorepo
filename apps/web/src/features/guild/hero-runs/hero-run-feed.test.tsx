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
  getGetHeroSpotVisitsQueryKey,
  useGetHeroRunHistory,
  useGetHeroRuns,
  type HeroRunResponseDto,
  type WorldMapSnapshot,
} from "@lootlog/client/main";
import { Capability } from "@lootlog/schema/permissions";
import { configureApiClients } from "@lootlog/client/transport";
import { createElement, type PropsWithChildren } from "react";
import { afterEach, expect, it, onTestFinished } from "vitest";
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
import { HERO_RUN_FEED } from "./hero-run-feed";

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

afterEach(cleanup);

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
          const { pathname } = new URL(new Request(input, init).url);
          await gate;

          return Response.json(
            pathname.endsWith("/history") ? responses.history : responses.board,
          );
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

it("moves a lap from the board to the history as soon as it ends", async () => {
  const { result, gateway, responses } = mount();
  await waitFor(() =>
    expect(result.current).toEqual({ board: [run], history: [] }),
  );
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

  client.setQueryData(visits, [
    {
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
    },
  ]);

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
