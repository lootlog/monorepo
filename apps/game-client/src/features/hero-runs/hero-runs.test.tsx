import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import {
  getGetGuildPermissionsQueryKey,
  getGetCurrentUserAccessibleGuildsQueryKey,
  getGetUserPreferencesQueryKey,
  type HeroRunResponseDto,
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
import { createRealtimeTest } from "@/test/realtime-test";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { HeroRuns } from "./hero-runs";
import { useHeroRunsStore } from "./hero-runs.store";

const zoons = { key: "zoons", name: "Zoons", lvl: 230 };

const standAt = (x: number, y: number) =>
  act(() =>
    setTestRuntimeGame({ hero: { accountId: "1", characterId: "1", x, y } }),
  );

beforeEach(() => {
  useHeroRunsStore.setState({ heroes: [zoons], focusedKey: null });
  useNpcsStore.getState().replaceNpcs([], true);
  useSettingsStore.setState({ guildIdByCharId: { "1": "guild-1" } });
});

async function openRuns(
  run: HeroRunResponseDto,
  otherRuns: readonly HeroRunResponseDto[] = [],
) {
  const test = createRealtimeTest();
  test.setSessionDiscordId("discord");
  const posted: { path: string; body: unknown }[] = [];
  let current = run;

  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: async (input, init) => {
        const request = new Request(input, init);
        const { pathname } = new URL(request.url);

        if (pathname.endsWith("/spot-visits")) return Response.json([]);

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
                  name: "Zoons",
                  lvl: 230,
                  kind: "HERO",
                  pos: [
                    [5, 5],
                    [50, 50],
                  ],
                },
              ],
            },
          ]);

        if (request.method === "POST") {
          posted.push({ path: pathname, body: await request.json() });
          current = { ...current, revision: current.revision + 1 };

          if (pathname.endsWith("/hero-runs")) {
            const joining = createHeroRun();
            current = {
              ...current,
              members: [...current.members, ...joining.members],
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

        return Response.json([...otherRuns, current]);
      },
    },
  });

  onTestFinished(restore);
  test.queryClient.setQueryData(
    getGetGuildPermissionsQueryKey({ guildId: "guild-1" }),
    [Capability.LOOTLOG_HERO_SIGHTINGS_WRITE],
  );
  test.queryClient.setQueryData(
    getGetCurrentUserAccessibleGuildsQueryKey(),
    [run, ...otherRuns].map(({ guildId }) => createTestGuild(guildId, guildId)),
  );
  test.queryClient.setQueryData(getGetUserPreferencesQueryKey(), {
    guildsOrder: [],
    hiddenGuildIds: [],
  });
  test.queryClient.setQueryData(queryKeys.heroRuns("luvia"), [
    ...otherRuns,
    run,
  ]);
  useWindowsStore.getState().setOpen("hero-runs", true);
  standAt(5, 5);
  render(<HeroRuns />, { wrapper: test.wrapper });
  test.open();
  await test.join([run.guildId, ...otherRuns.map(({ guildId }) => guildId)]);

  return { ...test, posted };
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

it("shows who already runs a hero and joins that run without counting maps for a bystander", async () => {
  const test = await openRuns(
    createHeroRun({
      members: [
        {
          member: createHeroSightingMember({
            userId: "other",
            displayName: "smj",
          }),
          leftAt: null,
        },
      ],
    }),
  );

  expect(await screen.findByText("Mapy 0/2 · smj szuka")).toBeVisible();
  standAt(50, 50);
  fireEvent.click(await screen.findByRole("button", { name: "Dołącz" }));
  await waitFor(() =>
    expect(test.posted).toEqual([
      {
        path: "/guilds/guild-1/hero-runs",
        body: { world: "luvia", heroName: "Zoons" },
      },
    ]),
  );
});

it("lets a teammate resume an interrupted search and check the remaining maps on the same run", async () => {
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
        { mapId: 43, name: "Torneg", visitedAt, visitedById: 7 },
      ],
    }),
  );

  fireEvent.click(await screen.findByRole("button", { name: /Zoons/ }));
  const checked = screen.getByRole("list", { name: "Sprawdzone mapy" });
  expect(within(checked).getByText("Torneg")).toBeVisible();
  expect(within(checked).getByText("Kora")).toBeVisible();
  expect(within(checked).getByRole("time")).toHaveAttribute(
    "datetime",
    visitedAt,
  );
  expect(within(checked).queryByText("Ithan")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /Do sprawdzenia/ }));
  const pending = screen.getByRole("list", { name: "Mapy do sprawdzenia" });
  expect(await within(pending).findByText("(50, 50)")).toBeVisible();
  expect(within(pending).queryByText("Torneg")).toBeNull();
  expect(within(pending).queryByRole("button")).toBeNull();
  expect(test.posted).toEqual([]);

  fireEvent.click(screen.getByRole("button", { name: "Wznów" }));
  expect(
    await screen.findByRole("button", { name: "Przestań szukać" }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Sprawdzone (1)" })).toBeEnabled();
  expect(
    screen.getByRole("button", { name: /Oznacz mapę „Ithan”/ }),
  ).toBeEnabled();
  standAt(50, 50);
  await waitFor(() =>
    expect(test.posted.at(-1)).toEqual({
      path: "/guilds/guild-1/hero-runs/1/visits",
      body: { mapId: 42 },
    }),
  );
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
