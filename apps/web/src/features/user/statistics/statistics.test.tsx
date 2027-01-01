import { TEST_THEME_CONTEXT } from "@/lib/testing/theme-context";
import { createTopBarSlots } from "@/lib/testing/top-bar-slots";
import { configureApiClients } from "@lootlog/client/transport";
import type { UserKillAnalyticsResponseDto } from "@lootlog/client/main";
// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, onTestFinished } from "vitest";
import "@/i18n/config";
import { ThemeContext } from "@/contexts/theme-context";
import { Statistics } from "./statistics";
import { parseStatisticsSearch } from "./statistics-search";

afterEach(cleanup);

function renderStatistics(
  url: string,
  response?: UserKillAnalyticsResponseDto,
) {
  const requests: URL[] = [];
  const lootRequests: URL[] = [];
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: (input) => {
          const url = new URL(
            input instanceof Request ? input.url : input.toString(),
          );

          if (url.pathname.endsWith("/characters"))
            return Promise.resolve(
              Response.json({
                characters: [
                  {
                    characterId: "7",
                    world: "tempest",
                    name: "Alpha",
                    level: 80,
                    profession: "w",
                    icon: null,
                  },
                  {
                    characterId: "7",
                    world: "luvia",
                    name: "Beta",
                    level: 40,
                    profession: "m",
                    icon: null,
                  },
                ],
              }),
            );

          if (url.pathname.endsWith("/stats/loots")) {
            lootRequests.push(url);

            return new Promise<Response>(() => {});
          }

          if (url.pathname.endsWith("/analytics")) {
            requests.push(url);

            return response
              ? Promise.resolve(Response.json(response))
              : new Promise<Response>(() => {});
          }

          return Promise.resolve(
            Response.json({
              totalKills: 5,
              worlds: ["luvia"],
            }),
          );
        },
      },
    }),
  );
  const root = createRootRoute();

  const auth = createRoute({
    getParentRoute: () => root,
    id: "_authenticated",
  });

  const route = createRoute({
    getParentRoute: () => auth,
    path: "@me/statistics",
    validateSearch: parseStatisticsSearch,
    component: Statistics,
  });

  const router = createRouter({
    routeTree: root.addChildren([auth.addChildren([route])]),
    history: createMemoryHistory({
      initialEntries: [url],
    }),
  });

  const queryClient = new QueryClient();
  const { actions, TopBarSlots } = createTopBarSlots();
  onTestFinished(() => {
    queryClient.clear();
    actions.remove();
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ThemeContext.Provider value={TEST_THEME_CONTEXT}>
        <TopBarSlots>
          <RouterProvider router={router} />
        </TopBarSlots>
      </ThemeContext.Provider>
    </QueryClientProvider>,
  );

  return { router, requests, lootRequests };
}

it("restores URL filters, keeps them while changing tabs, narrows only the monster ranking to the NPC type, and fetches the selected period", async () => {
  const { router, requests, lootRequests } = renderStatistics(
    "/@me/statistics?tab=activity&days=90&world=luvia&npcType=HERO",
  );

  await screen.findByRole("heading", { level: 1, name: "Statystyki" });
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(requests[0]?.searchParams.get("days")).toBe("90");
  expect(requests[0]?.searchParams.get("world")).toBe("luvia");
  expect(requests[0]?.searchParams.has("npcType")).toBe(false);
  expect(
    screen
      .getByRole("link", { name: "Aktywność" })
      .getAttribute("aria-current"),
  ).toBe("page");
  expect(
    screen.getByRole("link", { name: "Przegląd" }).getAttribute("aria-current"),
  ).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Potwory" }));
  await waitFor(() =>
    expect(router.state.location.search).toEqual({
      tab: "monsters",
      days: 90,
      world: "luvia",
      npcType: "HERO",
    }),
  );
  await waitFor(() =>
    expect(requests[requests.length - 1]?.searchParams.get("npcType")).toBe(
      "HERO",
    ),
  );
  expect(
    screen.getByRole("link", { name: "Potwory" }).getAttribute("aria-current"),
  ).toBe("page");
  expect(
    screen
      .getByRole("link", { name: "Aktywność" })
      .getAttribute("aria-current"),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Filtry/ }));
  fireEvent.click(await screen.findByRole("combobox", { name: "Okres" }));
  const weekOption = await screen.findByRole("option", { name: "7 dni" });
  fireEvent.pointerDown(weekOption, { pointerType: "mouse" });
  fireEvent.click(weekOption);
  await waitFor(() =>
    expect(
      requests.some(
        (request) =>
          request.searchParams.get("days") === "7" &&
          request.searchParams.get("world") === "luvia",
      ),
    ).toBe(true),
  );
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: "Escape",
  });
  fireEvent.click(await screen.findByRole("link", { name: "Łupy" }));
  await waitFor(() =>
    expect(
      lootRequests.some(
        (request) =>
          request.searchParams.get("days") === "7" &&
          request.searchParams.get("world") === "luvia" &&
          !request.searchParams.has("npcType"),
      ),
    ).toBe(true),
  );
});

it("keeps world-specific exclusions between loot and legend statistics and clears them", async () => {
  const { lootRequests, router } = renderStatistics(
    "/@me/statistics?tab=loots&excludedCharacters=tempest:7",
  );

  await waitFor(() =>
    expect(
      lootRequests[lootRequests.length - 1]?.searchParams.get(
        "excludedCharacters",
      ),
    ).toBe("tempest:7"),
  );
  fireEvent.click(await screen.findByRole("link", { name: "Legendy" }));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      tab: "legends",
      excludedCharacters: "tempest:7",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: /^Filtry/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Wyczyść" }));
  await waitFor(() =>
    expect(
      lootRequests[lootRequests.length - 1]?.searchParams.has(
        "excludedCharacters",
      ),
    ).toBe(false),
  );
});

const emptyAnalytics: UserKillAnalyticsResponseDto = {
  meta: {
    characterId: null,
    trackedSince: null,
    endDate: "2026-09-06",
    coverage: "unavailable",
  },
  overview: {
    totalKills: 0,
    averagePerDay: null,
    currentStreak: 0,
    longestStreak: 0,
  },
  daily: [],
  hourlyWeekday: [],
  types: [],
  npcs: [],
  worlds: [],
  records: { bestDay: null },
  comparison: {
    deltaKills: 0,
    deltaPercent: null,
  },
};

it("does not present unavailable dated history as zero kills", async () => {
  renderStatistics("/@me/statistics", emptyAnalytics);
  await screen.findByRole("heading", { level: 1, name: "Statystyki" });
  expect(await screen.findByText("Brak danych")).toBeTruthy();
  expect(
    screen.queryByText("Brak zarejestrowanych bić w tym okresie."),
  ).toBeNull();
  expect(
    screen.queryByRole("heading", { level: 2, name: "Przegląd" }),
  ).toBeNull();
});

it("narrows to a character on its world, says when its history starts, and drops it for another world", async () => {
  const response: UserKillAnalyticsResponseDto = {
    ...emptyAnalytics,
    meta: {
      characterId: "7",
      trackedSince: "2026-09-01T10:00:00Z",
      endDate: "2026-09-06",
      coverage: "partial",
    },
    overview: {
      totalKills: 3,
      averagePerDay: 3,
      currentStreak: 0,
      longestStreak: 1,
    },
    comparison: {
      deltaKills: 3,
      deltaPercent: null,
    },
  };

  const { router, requests } = renderStatistics(
    "/@me/statistics?world=luvia",
    response,
  );

  fireEvent.click(
    await screen.findByRole("combobox", {
      name: "Postać: Wszystkie postacie",
    }),
  );
  fireEvent.click(await screen.findByRole("option", { name: /Alpha/ }));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      characterId: "7",
      world: "tempest",
    }),
  );
  await waitFor(() =>
    expect(requests[requests.length - 1]?.searchParams.get("characterId")).toBe(
      "7",
    ),
  );
  expect(
    await screen.findByText(/Bicia postaci zapisujemy od 1\.09\.2026/),
  ).toBeTruthy();

  fireEvent.click(
    await screen.findByRole("combobox", { name: /^Postać: Alpha/ }),
  );
  fireEvent.click(await screen.findByRole("option", { name: /Beta/ }));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      characterId: "7",
      world: "luvia",
    }),
  );

  await router.navigate({
    to: "/@me/statistics",
    search: { tab: "overview", days: 30, world: "tempest", characterId: "7" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Filtry/ }));
  fireEvent.click(await screen.findByRole("combobox", { name: "Świat" }));
  const luvia = await screen.findByRole("option", { name: /Luvia/ });
  fireEvent.pointerDown(luvia, { pointerType: "mouse" });
  fireEvent.click(luvia);
  await waitFor(() =>
    expect(router.state.location.search).toEqual({
      tab: "overview",
      days: 30,
      world: "luvia",
    }),
  );
});

it("sorts a ranking from the filter panel of a narrow page, keeping the sort in the URL", async () => {
  const { router } = renderStatistics("/@me/statistics?tab=monsters&days=30");

  fireEvent.click(await screen.findByRole("button", { name: /^Filtry/ }));
  fireEvent.click(
    await screen.findByRole("combobox", { name: "Sortuj według" }),
  );
  const option = await screen.findByRole("option", { name: "Legendy" });
  fireEvent.pointerDown(option, { pointerType: "mouse" });
  fireEvent.click(option);
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      tab: "monsters",
      sort: "legends",
    }),
  );
  fireEvent.click(await screen.findByRole("combobox", { name: "Kolejność" }));

  const ascending = await screen.findByRole("option", {
    name: "Od najmniejszych",
  });

  fireEvent.pointerDown(ascending, { pointerType: "mouse" });
  fireEvent.click(ascending);
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      sort: "legends",
      asc: true,
    }),
  );
});

it.each([
  ["2026-08-23T22:00:00Z", "complete", "7", true],
  ["2026-08-23T23:00:00Z", "complete", "7", false],
  ["2026-08-22T11:00:00Z", "partial", null, true],
  [null, "partial", null, false],
] as const)(
  "only highlights the biggest gain when both periods have history starting at %s",
  async (trackedSince, coverage, characterId, complete) => {
    const npc = {
      world: "tempest",
      npcType: "HERO",
      npcLvl: 80,
      npcProf: null,
      npcIcon: null,
    };

    const url = "/@me/statistics?days=7&world=tempest";

    renderStatistics(characterId ? url + "&characterId=7" : url, {
      ...emptyAnalytics,
      meta: {
        characterId,
        coverage,
        trackedSince,
        endDate: "2026-09-06",
      },
      overview: { ...emptyAnalytics.overview, totalKills: 145 },
      comparison: { deltaKills: 24, deltaPercent: 20 },
      npcs: [
        {
          ...npc,
          npcId: 1,
          npcName: "A",
          totalKills: 100,
          deltaKills: 6,
          deltaPercent: 6.4,
        },
        {
          ...npc,
          npcId: 2,
          npcName: "B",
          totalKills: 41,
          deltaKills: 15,
          deltaPercent: 60,
        },
        {
          ...npc,
          npcId: 3,
          npcName: "C",
          totalKills: 4,
          deltaKills: 3,
          deltaPercent: 300,
        },
      ],
    });
    await screen.findByText("B");

    const gains = screen
      .getAllByRole("listitem")
      .filter((row) => within(row).queryByText(/^\+\d+$/));

    expect(gains).toHaveLength(complete ? 1 : 0);

    for (const row of gains) {
      expect(within(row).getByText("B")).toBeTruthy();
      expect(within(row).getByText("+15")).toBeTruthy();
    }

    expect(Boolean(screen.queryByText("+24"))).toBe(complete);
  },
);
