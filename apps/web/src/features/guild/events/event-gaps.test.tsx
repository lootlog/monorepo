// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { configureApiClients } from "@lootlog/client/transport";
import { createEventOverview } from "@/lib/testing/event";
import { createTestGateway } from "@/lib/testing/gateway";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { EventDetail } from "./event-detail";
import { EventGuardPage } from "./event-guard-page";
import { eventGuardSearchParams } from "./event-guard-search";

await initializeTestTranslations();

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const HOUR = 3_600_000;

const NOW = Date.parse("2026-08-01T12:00:00Z");

const createTarget = (id: string, npcId: number, mapName: string) => ({
  id,
  npcId,
  npcName: id,
  npcIcon: null,
  npcLvl: 100,
  locations: [],
  maps: [
    {
      id: `${id}-map`,
      mapId: npcId,
      mapName,
      locationId: null,
      assignedMembers: [],
    },
  ],
});

const createTimer = (heroId: string, npcId: number, startsIn: number) => ({
  heroId,
  npcId,
  windowId: `${heroId}-window`,
  world: "Fobos",
  npc: { name: heroId, icon: null },
  minSpawnTime: new Date(NOW + startsIn).toISOString(),
  maxSpawnTime: new Date(NOW + startsIn + 2 * HOUR).toISOString(),
});

it("leads from the overview to the unguarded maps of open windows only", async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });

  const heroNpcs = [
    createTarget("Otwarty", 1, "Las"),
    createTarget("Czekający", 2, "Step"),
  ];

  const event = createEventOverview({ heroNpcs });

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  onTestFinished(() => client.clear());
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input, init) => {
          const path = new URL(new Request(input, init).url).pathname;

          if (path.endsWith(`/events/${event.id}`)) return Response.json(event);

          if (path.endsWith("/maps"))
            return Response.json({ id: event.id, heroNpcs });

          if (path.endsWith("/timers"))
            return Response.json([
              createTimer("Otwarty", 1, -HOUR),
              createTimer("Czekający", 2, HOUR),
            ]);

          return Response.json([]);
        },
      },
    }),
  );

  const root = createRootRoute();

  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: "/$guildId/events/$eventId",
        component: EventDetail,
      }),
      createRoute({
        getParentRoute: () => root,
        path: "/$guildId/events/$eventId/respawn-watch",
        validateSearch: eventGuardSearchParams.decode,
        component: EventGuardPage,
      }),
    ]),
    history: createMemoryHistory({
      initialEntries: ["/guild-1/events/event-1"],
    }),
  });

  const { wrapper: Gateway } = createTestGateway({ connected: false });

  await router.load();
  render(
    <Gateway>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </Gateway>,
  );

  fireEvent.click(
    await screen.findByRole("link", { name: "events.guard.openGaps" }),
  );

  expect(await screen.findByText("Las")).toBeTruthy();
  expect(screen.queryByText("Step")).toBeNull();
});
