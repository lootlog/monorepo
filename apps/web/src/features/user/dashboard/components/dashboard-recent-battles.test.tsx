import { configureApiClients } from "@lootlog/client/transport";
import type { BattlesListResponseDto } from "@lootlog/client/battlelog";
import { createBattle, createBattleWarrior } from "@/lib/testing/battle";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import "@/i18n/config";
import { DashboardRecentBattles } from "./dashboard-recent-battles";

afterEach(cleanup);

function renderCard(battles: BattlesListResponseDto["battles"]) {
  const requests: URL[] = [];
  onTestFinished(
    configureApiClients({
      battlelog: {
        baseUrl: "https://battlelog.test",
        fetch: async (input) => {
          requests.push(
            new URL(input instanceof Request ? input.url : input.toString()),
          );

          const response: BattlesListResponseDto = {
            battles,
            pagination: { size: 5, hasNext: false, hasPrev: false },
            meta: { performance: { queryTime: 0 } },
          };

          return Response.json(response);
        },
      },
    }),
  );
  const root = createRootRoute();

  const route = createRoute({
    getParentRoute: () => root,
    path: "/@me",
    component: DashboardRecentBattles,
  });

  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/@me"] }),
  });

  const queryClient = new QueryClient();
  onTestFinished(() => queryClient.clear());
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return requests;
}

it("shows both characters with level and profession, world and the player-relative outcome with a battle detail link", async () => {
  const requests = renderCard([
    createBattle({
      id: "recent-1",
      characterId: "player",
      hasFlee: false,
      winningTeam: 2,
      world: "Luvia",
      createdAt: fixedNow.toISOString(),
      warriors: [
        createBattleWarrior({
          originalId: "player",
          name: "Wild",
          lvl: 100,
          team: 2,
        }),
        createBattleWarrior({
          originalId: "enemy",
          name: "Rywal",
          lvl: 110,
          team: 1,
        }),
      ],
    }),
  ]);

  const opponent = await screen.findByText("Rywal");
  expect(opponent.closest("a")?.getAttribute("href")).toBe(
    "/@me/battle-panel/battles/recent-1",
  );
  expect(screen.getByText("110w")).toBeTruthy();
  expect(screen.getByText("Wild")).toBeTruthy();
  expect(screen.getByText("100w")).toBeTruthy();
  expect(screen.getByRole("img", { name: "Wygrana" })).toBeTruthy();
  expect(screen.getByText(/Luvia/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Usuń" }));
  expect(await screen.findByRole("alertdialog")).toBeTruthy();

  expect(requests[0]?.searchParams.get("size")).toBe("5");
  expect(requests[0]?.searchParams.get("sortOrder")).toBe("desc");
  expect(requests[0]?.searchParams.get("includeTotal")).toBe("false");
});
