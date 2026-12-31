import { createUserPreferences } from "@/test/user-preferences-fixtures";
import { createCatchingConfig } from "@/test/lootlog-config-fixtures";
import { createTestGuild } from "@/test/guild-fixtures";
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
  getGetWorldMapQueryKey,
} from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import { Capability } from "@lootlog/schema/permissions";
import { decodeGameEvent } from "@/lib/margonem-runtime/decode-game-event";
import { queryKeys } from "@/lib/query-keys";
import { WorldMapProcessor } from "@/processors/world-map-processor";
import { useNpcsStore } from "@/store/npcs.store";
import { useSettingsStore } from "@/store/settings.store";
import { useWindowsStore } from "@/store/windows.store";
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
  delayIthan?: Promise<void>,
) {
  const test = createRealtimeTest();
  test.setSessionDiscordId("discord");
  const posted: { path: string; body: unknown }[] = [];
  const reported: number[] = [];

  const replies: (HeroRunResponseDto | Error)[] = [];

  const server = {
    snapshot: run,
    replies,
    reads: 0,
  };

  const runs = () =>
    server.snapshot ? [...otherRuns, server.snapshot] : otherRuns;

  const guilds = [
    run?.guildId ?? "guild-1",
    ...otherRuns.map(({ guildId }) => guildId),
  ];

  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: async (input, init) => {
        const request = new Request(input, init);
        const { pathname, searchParams } = new URL(request.url);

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

        const ids = searchParams.get("ids");

        if (ids === "42" && delayIthan) await delayIthan;

        if (pathname === "/maps/world")
          return Response.json(
            catalogMaps
              .filter(({ mapId }) => !ids || ids === String(mapId))
              .map(({ mapId, name }) => ({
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
          const reply = server.replies.shift();

          if (!reply) throw new Error("Unexpected request " + pathname);

          if (reply instanceof Error) throw reply;
          server.snapshot = reply;

          return Response.json(reply);
        }

        if (pathname !== "/hero-runs") return Response.json([]);
        server.reads++;

        return Response.json(runs());
      },
    },
  });

  onTestFinished(restore);

  const refreshConfig = () =>
    test.queryClient.setQueryData(
      getGetUserLootlogConfigByAccountIdQueryKey({ accountId: "1" }),
      createCatchingConfig({ "1": ["guild-1", "guild-2"] }, "1"),
    );

  refreshConfig();

  for (const guildId of guilds)
    test.queryClient.setQueryData(getGetGuildPermissionsQueryKey({ guildId }), [
      Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
    ]);
  test.queryClient.setQueryData(
    getGetCurrentUserAccessibleGuildsQueryKey(),
    guilds.map((guildId) => createTestGuild(guildId, guildId)),
  );
  test.queryClient.setQueryData(
    getGetUserPreferencesQueryKey(),
    createUserPreferences(),
  );
  test.queryClient.setQueryData(queryKeys.heroRuns("luvia"), [...runs()]);
  useWindowsStore.getState().setOpen("hero-runs", true);
  standAt(5, 5);
  render(<HeroRuns />, { wrapper: test.wrapper });
  test.open();
  await test.join(guilds);

  return { ...test, posted, reported, refreshConfig, server };
}

const checkedIthan = (run: HeroRunResponseDto): HeroRunResponseDto => ({
  ...run,
  revision: 2,
  maps: [
    {
      mapId: 42,
      name: "Ithan",
      visitedAt: new Date().toISOString(),
      visitedById: 1,
    },
    ...run.maps.slice(1),
  ],
});

it("checks a map off only after every spawn spot was in sight, then reports the hero it meets", async () => {
  const run = createHeroRun();
  const test = await openRuns(run);
  const checked = checkedIthan(run);
  test.server.replies.push(checked, {
    ...checked,
    revision: 3,
    outcome: "FOUND",
    endedAt: new Date().toISOString(),
    foundById: 1,
  });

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

it("uses the atlas until the game reports the current map has no exits", async () => {
  const processor = new WorldMapProcessor();
  onTestFinished(() => processor.reset());
  await openRuns(checkedIthan(createHeroRun()));
  const town = { id: 42, name: "Ithan", x: 64, y: 64, file: "ithan.jpg" };

  act(() => processor.handle(decodeGameEvent({ town })));
  expect(
    await screen.findByText("Następna mapa: Torneg przez Las"),
  ).toBeVisible();

  act(() => processor.handle(decodeGameEvent({ gw2: [] })));
  expect(
    screen.getByText("Brak znanej trasy do pozostałych map."),
  ).toBeVisible();

  act(() => processor.handle(decodeGameEvent({ gw2: [43, 1, 2, 0, 0] })));
  expect(screen.getByText("Następna mapa: Torneg")).toBeVisible();
});

it("checks maps off in the selected Organization while a run in another one is still open", async () => {
  const other = createHeroRun({ id: 2, guildId: "guild-2" });
  const test = await openRuns(other, [createHeroRun()]);
  test.server.replies.push(checkedIthan(other));

  fireEvent.click(await screen.findByRole("button", { name: "guild-2" }));
  standAt(50, 50);
  await waitFor(() =>
    expect(test.posted).toEqual([
      { path: "/guilds/guild-2/hero-runs/2/visits", body: { mapId: 42 } },
    ]),
  );
  expect(await screen.findByText(/Mapy 1\/2/)).toBeVisible();
  await test.receive({
    v: 1,
    type: "hero-run.updated",
    data: { organizationId: "guild-2", payload: other },
  });
  expect(screen.getByText(/Mapy 1\/2/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "guild-1" }));
  expect(await screen.findByText(/Mapy 0\/2/)).toBeVisible();
});

it("marks only the new map after teleporting while the previous catalog is pending", async () => {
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
  const map = { d: { id: 42 }, getOffset: () => [1500, 1500] };
  testRuntimeWindow.Engine = {
    apiData: { CALL_DRAW_ADD_TO_RENDERER: "frame" },
    map,
    renderer: { add: (d: RuntimeDrawable) => d.draw(context) },
  };

  const drawsMarker = () => {
    context.clearRect(0, 0, 256, 256);

    for (const draw of callbacks) draw();

    return context.getImageData(100, 100, 32, 32).data.some(Boolean);
  };

  const catalog = Promise.withResolvers<void>();

  const test = await openRuns(
    null,
    [createHeroRun({ id: 2, guildId: "guild-2" })],
    undefined,
    catalog.promise,
  );

  const ithan = getGetWorldMapQueryKey({ ids: "42" });
  await waitFor(() =>
    expect(test.queryClient.isFetching({ queryKey: ithan })).toBe(1),
  );
  act(() => useNpcsStore.getState().clearNpcs(true));
  map.d.id = 43;
  standAt(5, 5, 43);
  expect(drawsMarker()).toBe(false);
  act(() => useNpcsStore.getState().replaceNpcs([], true));

  await waitFor(() => expect(drawsMarker()).toBe(true));
  catalog.resolve();
  await waitFor(() =>
    expect(test.queryClient.isFetching({ queryKey: ithan })).toBe(0),
  );
  expect(drawsMarker()).toBe(true);
  standAt(50, 50, 43);
  await waitFor(() => expect(test.reported).toEqual([43, 43]));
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

  const active = createHeroRun({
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
  });

  const test = await openRuns(active);
  test.server.replies.push({
    ...active,
    revision: 2,
    members: [...active.members, ...createHeroRun().members],
    maps: [
      ...active.maps.slice(0, 2),
      { mapId: 44, name: "Las", visitedAt, visitedById: 1 },
    ],
    endedAt: visitedAt,
    outcome: "EMPTY",
  });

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
  expect(await screen.findByText(/^Nie znaleziono/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Przestań szukać" })).toBeNull();
  standAt(5, 5, 42);
  await waitFor(() => expect(test.reported.at(-1)).toBe(42));
  expect(test.posted).toHaveLength(1);
});

async function openBeforeRespawn(run: HeroRunResponseDto | null = null) {
  const test = await openRuns(run);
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

it("starts from zero after a timer reset instead of reporting visits to a hidden run", async () => {
  const earlier = new Date(Date.now() - 120_000).toISOString();

  const test = await openBeforeRespawn(
    createHeroRun({ startedAt: earlier, lastActivityAt: earlier }),
  );

  await screen.findByRole("button", { name: "Szukam" });
  await checkAllButLastSpot(test);
  expect(test.posted).toEqual([]);

  test.server.replies.push(completedSearch(createHeroRun({ id: 2 })));
  standAt(50, 50, 43);
  await waitFor(() =>
    expect(test.posted).toMatchObject([
      {
        path: "/guilds/guild-1/hero-runs",
        body: { detection: { mapIds: [42, 43] } },
      },
    ]),
  );
});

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

    const previous = test.server.snapshot;
    test.server.replies.push(
      previous
        ? {
            ...previous,
            revision: 2,
            endedAt: null,
            outcome: null,
            members: [...previous.members, ...createHeroRun().members],
          }
        : createHeroRun(),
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

async function checkAllButLastSpot(test: Awaited<ReturnType<typeof openRuns>>) {
  await waitFor(() => expect(test.reported).toEqual([42]));
  standAt(50, 50);
  await waitFor(() => expect(test.reported).toHaveLength(2));
  standAt(5, 5, 43);
  await waitFor(() => expect(test.reported).toEqual([42, 42, 43]));
}

it.each([
  {
    outcome: "INTERRUPTED",
    starts: [{ body: { detection: { mapIds: [42, 43] } } }],
  },
  { outcome: "FOUND", starts: [] },
  { outcome: "EMPTY", starts: [] },
] as const)(
  "applies the automatic start delay only after completed searches ($outcome)",
  async ({ outcome, starts }) => {
    const endedAt = new Date(Date.now() - 60_000).toISOString();

    const previous = createHeroRun({
      startedAt: endedAt,
      lastActivityAt: endedAt,
      endedAt,
      outcome,
      members: [
        {
          member: createHeroSightingMember({ memberId: 7, userId: "other" }),
          leftAt: endedAt,
        },
      ],
    });

    const test = await openRuns(
      outcome === "EMPTY" ? completedSearch(previous) : previous,
    );

    await checkAllButLastSpot(test);
    expect(test.posted).toEqual([]);
    test.server.replies.push(completedSearch(createHeroRun({ id: 2 })));
    standAt(50, 50, 43);
    await waitFor(() => expect(test.reported).toEqual([42, 42, 43, 43]));

    expect(test.posted).toMatchObject(starts);
  },
);

it("starts automatically before the earliest respawn after two complete maps even if another hero was picked between them", async () => {
  const test = await openBeforeRespawn();

  await checkAllButLastSpot(test);
  act(() => addPickedHero({ key: "braciszek", name: "Braciszek", lvl: 215 }));
  expect(test.posted).toEqual([]);
  test.server.replies.push(completedSearch(createHeroRun()));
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

function completedSearch(started: HeroRunResponseDto): HeroRunResponseDto {
  return {
    ...started,
    endedAt: started.startedAt,
    outcome: "EMPTY",
    maps: started.maps.map((map) => ({
      ...map,
      visitedAt: started.startedAt,
      visitedById: 1,
    })),
  };
}

it("starts counting maps again after switching Organizations", async () => {
  const test = await openRuns(null, [
    createHeroRun({
      id: 2,
      guildId: "guild-2",
      members: [{ member: createHeroSightingMember(), leftAt: null }],
      hero: { name: "Braciszek", key: "braciszek", lvl: 215 },
    }),
  ]);

  await waitFor(() => expect(test.reported).toEqual([42]));
  standAt(50, 50);
  await waitFor(() => expect(test.reported).toEqual([42, 42]));
  standAt(25, 25, 43);
  fireEvent.click(await screen.findByRole("button", { name: "guild-2" }));
  standAt(5, 5, 43);
  await waitFor(() => expect(test.reported.at(-1)).toBe(43));
  standAt(50, 50, 43);
  await waitFor(() => expect(test.reported).toEqual([42, 42, 43, 43]));
  expect(test.posted).toEqual([]);
  standAt(5, 5);
  await waitFor(() => expect(test.reported.at(-1)).toBe(42));
  test.server.replies.push(
    completedSearch(createHeroRun({ guildId: "guild-2", id: 3 })),
  );
  standAt(50, 50);
  await waitFor(() =>
    expect(test.posted).toMatchObject([
      {
        path: "/guilds/guild-2/hero-runs",
        body: { detection: { mapIds: [43, 42] } },
      },
    ]),
  );
});

it("recovers a missed map after reconnect and rejects a delayed earlier revision", async () => {
  const initial = createHeroRun();
  const test = await openRuns(initial);
  expect(await screen.findByText(/Mapy 0\/2/)).toBeVisible();
  test.server.snapshot = checkedIthan(initial);
  await test.join();
  expect(await screen.findByText(/Mapy 1\/2/)).toBeVisible();
  const finished = { ...completedSearch(initial), revision: 3 };
  await test.receive({
    v: 1,
    type: "hero-run.updated",
    data: { organizationId: "guild-1", payload: finished },
  });
  expect(await screen.findByText(/^Nie znaleziono/)).toBeVisible();
  await test.receive({
    v: 1,
    type: "hero-run.updated",
    data: { organizationId: "guild-1", payload: initial },
  });
  expect(screen.getByText(/^Nie znaleziono/)).toBeVisible();
  expect(test.posted).toEqual([]);
});

const las = { mapId: 44, name: "Las", visitedAt: null, visitedById: null };

async function loseStartResponse(snapshot: HeroRunResponseDto | null) {
  const test = await openRuns(null, [], [...createHeroRun().maps, las]);
  await checkAllButLastSpot(test);
  test.server.replies.push(new TypeError("Network unavailable"));
  test.server.snapshot = snapshot;
  const before = test.server.reads;
  standAt(50, 50, 43);
  await waitFor(() => expect(test.server.reads).toBeGreaterThan(before));
  expect(test.posted).toMatchObject([
    { body: { detection: { mapIds: [42, 43] } } },
  ]);

  return test;
}

it("restores both checked maps without another start when the server saved the search before disconnect", async () => {
  const started = createHeroRun();

  const test = await loseStartResponse({
    ...started,
    maps: [...completedSearch(started).maps, las],
  });

  expect(await screen.findByText(/Mapy 2\/3/)).toBeVisible();
  expect(
    await screen.findByRole("button", { name: "Przestań szukać" }),
  ).toBeEnabled();
  expect(test.posted).toHaveLength(1);
});

it("allows retry without claiming unconfirmed maps if the automatic start never reached the server", async () => {
  const test = await loseStartResponse(null);
  const started = createHeroRun();
  test.server.replies.push({ ...started, maps: [...started.maps, las] });
  const retry = await screen.findByRole("button", { name: "Szukam" });
  await waitFor(() => expect(retry).toBeEnabled());
  fireEvent.click(retry);
  expect(await screen.findByText(/Mapy 0\/3/)).toBeVisible();
  expect(test.posted.at(-1)).toEqual({
    path: "/guilds/guild-1/hero-runs",
    body: { world: "luvia", heroName: "Zoons" },
  });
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

  const paused = createHeroRun({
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
  });

  const test = await openRuns(paused);
  test.server.replies.push({
    ...checkedIthan(paused),
    members: [...paused.members, ...createHeroRun().members],
    lastActivityAt: new Date().toISOString(),
    endedAt: null,
    outcome: null,
  });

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
  const starts: string[] = [];
  const reports: number[] = [];
  test.queryClient.setQueryData(
    getGetUserLootlogConfigByAccountIdQueryKey({ accountId: "1" }),
    createCatchingConfig({ "1": ["guild-1"] }, "1"),
  );
  test.queryClient.setQueryData(
    getGetGuildPermissionsQueryKey({ guildId: "guild-1" }),
    [Capability.LOOTLOG_HERO_SIGHTINGS_WRITE],
  );
  standAt(5, 7);
  let visitor = "Lidia";
  const visitedAt = "2026-12-28T00:01:00Z";

  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: async (input, init) => {
        const request = new Request(input, init);
        const { pathname, searchParams } = new URL(request.url);

        if (request.method === "POST" && pathname.endsWith("/hero-runs"))
          starts.push(pathname);

        if (
          pathname === "/maps/world" &&
          (searchParams.get("npcName") === zoons.name ||
            searchParams.get("ids") === "42")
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

        if (request.method === "POST" && pathname.endsWith("/spot-visits")) {
          reports.push((await request.json()).mapId);

          return new Response(null, { status: 204 });
        }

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
  expect(reports).toContain(42);
  expect(starts).toEqual([]);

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
