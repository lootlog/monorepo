// @vitest-environment happy-dom
import { createBattle } from "@/lib/testing/battle";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { Route } from "../../routes/battles.$id";
import { configureApiClients } from "@lootlog/client/transport";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import type { RouterContext } from "@/App";
import { PublicBattle } from "./public-battle";

await initializeTestTranslations({
  "battleUi.log.loadError": "Nie udało się wczytać przebiegu walki",
  "common.actions.retry": "Spróbuj ponownie",
});

afterEach(cleanup);

it("opens a public battle whose replay fails and loads the replay on retry", async () => {
  let replayAvailable = false;

  const replay = {
    battleId: "battle-1",
    timestamp: "2026-01-01T00:00:00.000Z",
    rawData: {
      accountId: "account",
      characterId: "character",
      world: "fobos",
      events: [],
    },
  };

  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);

    if (url.pathname.endsWith("/raw")) {
      return replayAvailable
        ? Response.json(replay)
        : Response.json({ message: "Unavailable" }, { status: 500 });
    }

    if (url.pathname.endsWith("/timeline")) {
      return Response.json({}, { status: 404 });
    }

    return Response.json(createBattle({ public: true }));
  });

  onTestFinished(
    configureApiClients({
      battlelog: { baseUrl: "https://battlelog.test", fetch },
    }),
  );
  const root = createRootRouteWithContext<RouterContext>()();

  const route = createRoute({
    getParentRoute: () => root,
    path: "/battles/$id",
    loader: Route.options.loader,
    component: PublicBattle,
  });

  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/battles/battle-1"] }),
    context: {
      queryClient: new QueryClient({
        defaultOptions: { queries: { retry: false } },
      }),
    },
  });

  render(
    <QueryClientProvider client={router.options.context.queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  const retry = await screen.findByRole("button", {
    name: "Spróbuj ponownie",
  });

  replayAvailable = true;
  fireEvent.click(retry);

  await waitFor(() =>
    expect(
      screen.queryByText("Nie udało się wczytać przebiegu walki"),
    ).toBeNull(),
  );
});
