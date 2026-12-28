import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, it, vi, onTestFinished } from "vitest";
import {
  getGetGuildPermissionsQueryKey,
  getGetUserLootlogConfigByAccountIdQueryKey,
  getGetCurrentUserAccessibleGuildsQueryKey,
  getGetUserPreferencesQueryKey,
  type HeroRunResponseDto,
  type StartHeroRunDto,
} from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import { Capability } from "@lootlog/schema/permissions";
import { queryKeys } from "@/lib/query-keys";
import { useNpcsStore } from "@/store/npcs.store";
import { useSettingsStore } from "@/store/settings.store";
import { useWindowsStore } from "@/store/windows.store";
import { createTestGuild } from "@/test/guild-preferences-test";
import { createHeroRun } from "@/test/hero-run-fixtures";
import { createHeroSightingMember } from "@/test/hero-sighting-fixtures";
import { ownerAccessPolicy } from "@/test/realtime-wire";
import { createTimerFixture } from "@/test/timer-fixtures";
import { createRealtimeTest } from "@/test/realtime-test";
import { installTestCanvas } from "@/test/canvas";
import type { RuntimeDrawable } from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import {
  testRuntimeWindow,
  setTestRuntimeGame,
} from "@/test/test-runtime-window";
import { HeroRuns } from "./hero-runs";
import { addPickedHero, useHeroRunsStore } from "./hero-runs.store";

const zoons = { key: "zoons", name: "Zoons", lvl: 230 };

const standAt = (x: number, y: number, mapId = 42) =>
  act(() =>
    setTestRuntimeGame({
      map: {
        id: mapId,
        name: mapId === 42 ? "Ithan" : "Torneg",
        visibility: 30,
      },
      hero: { accountId: "1", characterId: "1", x, y },
    }),
  );

beforeEach(() => {
  useHeroRunsStore.setState({ heroes: [zoons], focusedKey: null });
  useNpcsStore.getState().replaceNpcs([], true);
  useSettingsStore.setState({ guildIdByCharId: { "1": "guild-1" } });
});

async function openRuns(
  run: HeroRunResponseDto | null,
  otherRuns: readonly HeroRunResponseDto[] = [],
  catalogMaps = run?.maps ?? createHeroRun().maps,
) {
  const test = createRealtimeTest();
  test.setSessionDiscordId("discord");
  const posted: { path: string; body: unknown }[] = [];
  const reported: number[] = [];
  let current = run ?? createHeroRun({ members: [] });

  const runs = () =>
    run || posted.length ? [...otherRuns, current] : otherRuns;

  const guilds = [current.guildId, ...otherRuns.map(({ guildId }) => guildId)];

  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: async (input, init) => {
        const request = new Request(input, init);
        const { pathname } = new URL(request.url);

        if (pathname.endsWith("/spot-visits")) {
          if (request.method !== "POST") return Response.json([]);
          reported.push((await request.json()).mapId);

          return new Response(null, { status: 204 });
        }

        if (pathname === "/maps/atlas")
          return Response.json([
            {
              mapId: 42,
              name: "Ithan",
              width: 64,
              height: 64,
              gateways: [{ id: 44, x: 1, y: 1 }],
            },
            {
              mapId: 44,
              name: "Las",
              width: 64,
              height: 64,
              gateways: [{ id: 43, x: 1, y: 1 }],
            },
          ]);

        if (pathname === "/maps/world")
          return Response.json(
            catalogMaps.map(({ mapId, name }) => ({
              mapId,
              name,
              file: name + ".png",
              width: 64,
              height: 64,
              gateways: [],
              revision: "1",
              spawns: [
                {
                  name: "Zoons",
                  lvl: 230,
                  kind: "HERO",
                  pos: [
                    [5, 5],
                    [50, 50],
                  ],
                },
              ],
            })),
          );

        if (request.method === "POST") {
          const body = await request.json();
          posted.push({ path: pathname, body });
          current = { ...current, revision: current.revision + 1 };

          if (pathname.endsWith("/hero-runs")) {
            const joining = createHeroRun();
            const { detection }: StartHeroRunDto = body;
            current = {
              ...current,
              members: [...current.members, ...joining.members],
              maps: current.maps.map((map) =>
                detection?.mapIds.includes(map.mapId)
                  ? { ...map, visitedAt: joining.startedAt, visitedById: 1 }
                  : map,
              ),
              outcome: null,
              endedAt: null,
              lastActivityAt: joining.lastActivityAt,
            };
          }

          if (pathname.endsWith("/visits"))
            current = {
              ...current,
              maps: current.maps.map((map) =>
                map.mapId === 42
                  ? { ...map, visitedAt: current.startedAt, visitedById: 1 }
                  : map,
              ),
            };

          return Response.json(current);
        }

        return Response.json(runs());
      },
    },
  });

  onTestFinished(restore);

  const refreshConfig = () =>
    test.queryClient.setQueryData(
      getGetUserLootlogConfigByAccountIdQueryKey({ accountId: "1" }),
      { "1": { catchingGuildIds: ["guild-1", "guild-2"] } },
    );

  refreshConfig();
  test.queryClient.setQueryData(
    getGetGuildPermissionsQueryKey({ guildId: "guild-1" }),
    [Capability.LOOTLOG_HERO_SIGHTINGS_WRITE],
  );
  test.queryClient.setQueryData(
    getGetCurrentUserAccessibleGuildsQueryKey(),
    guilds.map((guildId) => createTestGuild(guildId, guildId)),
  );
  test.queryClient.setQueryData(getGetUserPreferencesQueryKey(), {
    guildsOrder: [],
    hiddenGuildIds: [],
  });
  test.queryClient.setQueryData(queryKeys.heroRuns("luvia"), runs());
  useWindowsStore.getState().setOpen("hero-runs", true);
  standAt(5, 5);
  render(<HeroRuns />, { wrapper: test.wrapper });
  test.open();
  await test.join(guilds);

  return { ...test, posted, reported, refreshConfig };
}

it("checks a map off only after every spawn spot was in sight, then reports the hero it meets", async () => {
  const test = await openRuns(createHeroRun());

  expect(await screen.findByText("Koordy 1/2")).toBeVisible();
  expect(test.posted).toEqual([]);

  standAt(50, 50);
  await waitFor(() =>
    expect(test.posted).toEqual([
      { path: "/guilds/guild-1/hero-runs/1/visits", body: { mapId: 42 } },
    ]),
  );
  expect(
    await screen.findByText("Następna mapa: Torneg przez Las"),
  ).toBeVisible();

  act(() =>
    useNpcsStore.getState().applyNpcBatch({
      upserts: [
        {
          id: 7,
          templateId: 7,
          x: 48,
          y: 50,
          icon: "zoons.gif",
          name: "Zoons",
          profession: "w",
          type: 2,
          weight: 80,
          level: 230,
        },
      ],
    }),
  );
  await waitFor(() =>
    expect(test.posted.at(-1)).toEqual({
      path: "/guilds/guild-1/hero-runs/1/finish",
      body: { outcome: "FOUND" },
    }),
  );
});

it("checks maps off in the selected Organization while a run in another one is still open", async () => {
  const test = await openRuns(createHeroRun({ id: 2, guildId: "guild-2" }), [
    createHeroRun(),
  ]);

  fireEvent.click(await screen.findByRole("button", { name: "guild-2" }));
  standAt(50, 50);
  await waitFor(() =>
    expect(test.posted).toEqual([
      { path: "/guilds/guild-2/hero-runs/2/visits", body: { mapId: 42 } },
    ]),
  );
});

it("draws the unvisited spawn on the game map before joining and clears it on sight", async () => {
  const { context } = installTestCanvas().create(256, 256);
  const callbacks = new Set<() => void>();
  const { API, Engine } = testRuntimeWindow;
  onTestFinished(() => {
    testRuntimeWindow.API = API;
    testRuntimeWindow.Engine = Engine;
  });
  testRuntimeWindow.API = {
    addCallbackToEvent: (_event: string, callback: () => void) =>
      callbacks.add(callback),
    removeCallbackFromEvent: (_event: string, callback: () => void) =>
      callbacks.delete(callback),
  };
  testRuntimeWindow.Engine = {
    apiData: { CALL_DRAW_ADD_TO_RENDERER: "frame" },
    map: { d: { id: 42 }, getOffset: () => [1500, 1500] },
    renderer: { add: (d: RuntimeDrawable) => d.draw(context) },
  };

  const drawsMarker = () => {
    context.clearRect(0, 0, 256, 256);

    for (const draw of callbacks) draw();

    return context.getImageData(100, 100, 32, 32).data.some(Boolean);
  };

  const test = await openRuns(null, [
    createHeroRun({ id: 2, guildId: "guild-2" }),
  ]);

  await waitFor(() => expect(drawsMarker()).toBe(true));
  standAt(50, 50);
  expect(drawsMarker()).toBe(false);
  expect(test.posted).toEqual([]);
});

it("keeps a map unchecked when its spawn coordinates are missing from the catalog", async () => {
  const run = createHeroRun();
  const test = await openRuns(run, [], run.maps.slice(1));

  const toggle = await screen.findByRole("button", { name: /Zoons/ });
  await act(async () => {
    fireEvent.click(toggle);
  });
  const pending = screen.getByRole("list", { name: "Mapy do sprawdzenia" });
  expect(await within(pending).findByText("(50, 50)")).toBeVisible();
  expect(test.posted).toEqual([]);
  expect(within(pending).getByText("Ithan")).toBeVisible();
});

it("joins an active search only on the remaining map, even after farming two checked ones", async () => {
  const visitedAt = new Date().toISOString();

  const test = await openRuns(
    createHeroRun({
      maps: [
        { mapId: 42, name: "Ithan", visitedAt, visitedById: 7 },
        { mapId: 43, name: "Torneg", visitedAt, visitedById: 7 },
        { mapId: 44, name: "Las", visitedAt: null, visitedById: null },
      ],
      members: [
        {
          member: createHeroSightingMember({
            memberId: 7,
            userId: "other",
            displayName: "smj",
          }),
          leftAt: null,
        },
      ],
    }),
  );

  expect(await screen.findByText("Mapy 2/3 · smj szuka")).toBeVisible();
  await waitFor(() => expect(test.reported).toEqual([42]));
  standAt(50, 50);
  await waitFor(() => expect(test.reported).toHaveLength(2));
  standAt(5, 5, 43);
  await waitFor(() => expect(test.reported).toHaveLength(3));
  standAt(50, 50, 43);
  await waitFor(() => expect(test.reported).toEqual([42, 42, 43, 43]));
  standAt(5, 5, 44);
  await waitFor(() => expect(test.reported).toHaveLength(5));
  expect(test.posted).toEqual([]);
  standAt(50, 50, 44);
  await waitFor(() =>
    expect(test.posted).toMatchObject([
      { body: { detection: { mapIds: [44] } } },
    ]),
  );
});

async function openBeforeRespawn() {
  const test = await openRuns(null);
  const timer = createTimerFixture();

  act(() => {
    test.queryClient.setQueryData(queryKeys.timers("luvia"), [
      {
        ...timer,
        npc: { ...timer.npc, name: zoons.name, lvl: zoons.lvl },
        updatedAt: new Date(Date.now() - 60_000).toISOString(),
        minSpawnTime: new Date(Date.now() + 60_000).toISOString(),
        maxSpawnTime: new Date(Date.now() + 120_000).toISOString(),
      },
    ]);
  });
  await screen.findByTitle("Czas do najwcześniejszego respu");

  return test;
}

it.each(["Szukam", "Dołącz", "Wznów"])(
  "lets a player sign up with %s without claiming any map",
  async (action) => {
    const visitedAt = new Date().toISOString();
    const paused = action === "Wznów";

    const test =
      action === "Szukam"
        ? await openBeforeRespawn()
        : await openRuns(
            createHeroRun({
              members: [
                {
                  member: createHeroSightingMember({
                    memberId: 7,
                    userId: "other",
                  }),
                  leftAt: paused ? visitedAt : null,
                },
              ],
              endedAt: paused ? visitedAt : null,
              outcome: paused ? "INTERRUPTED" : null,
              maps: [
                {
                  mapId: 42,
                  name: "Ithan",
                  visitedAt: null,
                  visitedById: null,
                },
                { mapId: 43, name: "Torneg", visitedAt, visitedById: 7 },
              ],
            }),
          );

    fireEvent.click(await screen.findByRole("button", { name: action }));
    expect(
      await screen.findByRole("button", { name: "Przestań szukać" }),
    ).toBeVisible();
    expect(await screen.findByText("Koordy 1/2")).toBeVisible();
    expect(test.posted).toEqual([
      {
        path: "/guilds/guild-1/hero-runs",
        body: { world: "luvia", heroName: "Zoons" },
      },
    ]);
  },
);

it("starts automatically before the earliest respawn after two complete maps even if another hero was picked between them", async () => {
  const test = await openBeforeRespawn();

  await waitFor(() => expect(test.reported).toEqual([42]));
  standAt(50, 50);
  await waitFor(() => expect(test.reported).toHaveLength(2));
  standAt(5, 5, 43);
  await waitFor(() => expect(test.reported).toEqual([42, 42, 43]));
  act(() => addPickedHero({ key: "braciszek", name: "Braciszek", lvl: 215 }));
  expect(test.posted).toEqual([]);
  standAt(50, 50, 43);
  await waitFor(() =>
    expect(test.posted).toEqual([
      {
        path: "/guilds/guild-1/hero-runs",
        body: {
          world: "luvia",
          heroName: "Zoons",
          detection: { mapIds: [42, 43], accountId: "1", characterId: "1" },
        },
      },
    ]),
  );
});

it("ignores repeat checks of the same map and pairs more than five minutes apart", async () => {
  const test = await openRuns(null);

  onTestFinished(() => {
    vi.useRealTimers();
  });
  await waitFor(() => expect(test.reported).toEqual([42]));
  standAt(50, 50);
  await waitFor(() => expect(test.reported).toEqual([42, 42]));
  expect(test.posted).toEqual([]);
  standAt(5, 5, 43);
  await waitFor(() => expect(test.reported).toEqual([42, 42, 43]));
  standAt(5, 5);
  await waitFor(() => expect(test.reported).toHaveLength(4));
  standAt(50, 50);
  await waitFor(() => expect(test.reported).toHaveLength(5));
  expect(test.posted).toEqual([]);
  vi.setSystemTime(Date.now() + 301_000);
  test.refreshConfig();
  standAt(5, 5, 43);
  await waitFor(() => expect(test.reported).toHaveLength(6));
  standAt(50, 50, 43);
  await waitFor(() =>
    expect(test.reported).toEqual([42, 42, 43, 42, 42, 43, 43]),
  );
  expect(test.posted).toEqual([]);
});

it("resumes a teammate's interrupted search after one complete map and keeps earlier checks", async () => {
  const visitedAt = "2026-03-21T17:23:00Z";

  const test = await openRuns(
    createHeroRun({
      startedAt: visitedAt,
      lastActivityAt: visitedAt,
      endedAt: visitedAt,
      outcome: "INTERRUPTED",
      members: [
        {
          member: createHeroSightingMember({
            userId: "other",
            memberId: 7,
            displayName: "Kora",
          }),
          leftAt: visitedAt,
        },
      ],
      maps: [
        { mapId: 42, name: "Ithan", visitedAt: null, visitedById: null },
        { mapId: 43, name: "Torneg", visitedAt: null, visitedById: null },
        { mapId: 44, name: "Las", visitedAt: null, visitedById: null },
        { mapId: 45, name: "Karka-han", visitedAt, visitedById: 7 },
      ],
    }),
  );

  fireEvent.click(await screen.findByRole("button", { name: /Zoons/ }));
  const checked = screen.getByRole("list", { name: "Sprawdzone mapy" });
  expect(within(checked).getByText("Karka-han")).toBeVisible();
  expect(within(checked).getByText("Kora")).toBeVisible();
  expect(within(checked).getByRole("time")).toHaveAttribute(
    "datetime",
    visitedAt,
  );
  expect(within(checked).queryByText("Ithan")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /Do sprawdzenia/ }));
  const pending = screen.getByRole("list", { name: "Mapy do sprawdzenia" });
  expect(await within(pending).findAllByText("(50, 50)")).toHaveLength(3);
  expect(within(pending).queryByText("Karka-han")).toBeNull();
  expect(within(pending).queryByRole("button")).toBeNull();
  expect(test.posted).toEqual([]);

  await waitFor(() => expect(test.reported).toEqual([42]));
  standAt(50, 50);
  expect(
    await screen.findByRole("button", { name: "Przestań szukać" }),
  ).toBeVisible();
  expect(test.posted).toEqual([
    {
      path: "/guilds/guild-1/hero-runs",
      body: {
        world: "luvia",
        heroName: "Zoons",
        detection: { mapIds: [42], accountId: "1", characterId: "1" },
      },
    },
  ]);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Sprawdzone (2)" }));
  });
  const resumed = screen.getByRole("list", { name: "Sprawdzone mapy" });
  expect(within(resumed).getByText("Kora")).toBeVisible();
  expect(within(resumed).getByText("Ithan")).toBeVisible();
  expect(within(resumed).queryByText("Torneg")).toBeNull();
});

it("shows and refreshes the last visitor of a spawn without starting a search", async () => {
  const test = createRealtimeTest();
  test.setSessionDiscordId("discord");
  let visitor = "Lidia";
  const visitedAt = "2026-12-28T00:01:00Z";

  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: async (input, init) => {
        const request = new Request(input, init);
        const { pathname, searchParams } = new URL(request.url);

        if (
          pathname === "/maps/world" &&
          searchParams.get("npcName") === zoons.name
        )
          return Response.json([
            {
              mapId: 42,
              name: "Ithan",
              file: "ithan.png",
              width: 64,
              height: 64,
              gateways: [],
              revision: "1",
              spawns: [
                {
                  kind: "HERO",
                  lvl: 230,
                  name: zoons.name,
                  pos: [
                    [5, 7],
                    [6, 7],
                    [5, 8],
                  ],
                },
              ],
            },
          ]);

        if (
          request.method === "GET" &&
          pathname === "/guilds/guild-1/hero-runs/spot-visits" &&
          searchParams.get("heroName") === zoons.name &&
          searchParams.get("world") === "luvia"
        )
          return Response.json([
            {
              heroName: zoons.name,
              heroLvl: zoons.lvl,
              world: "luvia",
              mapName: "Ithan",
              mapId: 42,
              x: 5,
              y: 7,
              visitedAt,
              member: createHeroSightingMember({ displayName: visitor }),
            },
          ]);

        return Response.json([]);
      },
    },
  });

  onTestFinished(restore);
  useWindowsStore.getState().setOpen("hero-runs", true);
  render(<HeroRuns />, { wrapper: test.wrapper });
  test.open();
  await test.join();
  fireEvent.click(await screen.findByRole("button", { name: /Zoons/ }));
  expect(await screen.findByText("Lidia")).toBeVisible();
  expect(await screen.findByText("(6, 7)")).toBeVisible();
  expect(screen.getByText("(5, 8)")).toBeVisible();
  expect(screen.getAllByText("Brak wizyty")).toHaveLength(2);
  expect(screen.getByText("(5, 7)")).toBeVisible();
  visitor = "Sowa";
  fireEvent.click(screen.getByRole("button", { name: "Odśwież wizyty" }));
  expect(await screen.findByText("Sowa")).toBeVisible();
  expect(screen.queryByText("Lidia")).not.toBeInTheDocument();

  await test.receive({
    v: 1,
    type: "permissions.updated",
    data: {
      changes: [],
      organizationIds: [],
      subscriptionScopes: [],
      accessPolicy: ownerAccessPolicy([]),
    },
  });
  expect(screen.queryByText("Sowa")).not.toBeInTheDocument();
});
