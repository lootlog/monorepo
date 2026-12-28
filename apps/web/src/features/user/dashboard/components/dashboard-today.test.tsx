import { configureApiClients } from "@lootlog/client/transport";
import type { UserKillAnalyticsResponseDto } from "@lootlog/client/main";
import type { UserOnlineResponseDto } from "@lootlog/client/activity";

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
import { DashboardToday } from "./dashboard-today";

afterEach(cleanup);

const online: UserOnlineResponseDto = {
  timezone: "Europe/Warsaw",
  trackingStartedAt: null,
  lastObservedAt: null,
  status: "fresh",
  world: null,
  days: [],
};

const analyticsDefaults: UserKillAnalyticsResponseDto = {
  meta: {
    characterId: null,
    trackedSince: null,
    endDate: "2026-09-06",
    coverage: "complete",
  },
  overview: {
    totalKills: 12,
    averagePerDay: 10,
    currentStreak: 3,
    longestStreak: 5,
  },
  daily: [],
  hourlyWeekday: [],
  types: [],
  npcs: [],
  worlds: [],
  records: { bestDay: null },
  comparison: {
    deltaKills: 12,
    deltaPercent: null,
  },
};

function renderToday({
  analytics,
  onlineResponse = online,
}: {
  analytics: Array<UserKillAnalyticsResponseDto | undefined>;
  onlineResponse?: UserOnlineResponseDto;
}) {
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async () => {
          const next = analytics.shift();

          return next
            ? Response.json(next)
            : Response.json({ message: "Unavailable" }, { status: 503 });
        },
      },
      activity: {
        baseUrl: "https://activity.test",
        fetch: async () => Response.json(onlineResponse),
      },
    }),
  );
  const root = createRootRoute();

  const route = createRoute({
    getParentRoute: () => root,
    path: "/@me",
    component: DashboardToday,
  });

  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/@me"] }),
  });

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  onTestFinished(() => queryClient.clear());
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Warsaw",
}).format(fixedNow);

const killsTile = () =>
  screen.getByText("Bicia dziś").parentElement?.textContent ?? "";

it("shows failed kill statistics as unknown with a retry, not as zero kills", async () => {
  renderToday({
    analytics: [
      undefined,
      {
        ...analyticsDefaults,
        daily: [{ date: today, kills: 12, partial: false }],
      },
    ],
  });

  const alert = await screen.findByRole("alert");

  expect(alert.textContent).toContain("Nie udało się wczytać statystyk.");
  expect(killsTile()).not.toContain("0");

  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));

  expect(await screen.findByText("12")).toBeTruthy();
  expect(killsTile()).toContain("+2");
  expect(screen.queryByRole("alert")).toBeNull();
});

it("marks stale online collection instead of presenting it as current", async () => {
  renderToday({
    analytics: [],
    onlineResponse: { ...online, status: "stale" },
  });

  expect(await screen.findByText("Dane mogą być niepełne")).toBeTruthy();
});

it("keeps a known zero without reporting a zero difference against a missing average", async () => {
  renderToday({
    analytics: [
      {
        ...analyticsDefaults,
        overview: {
          totalKills: 0,
          averagePerDay: null,
          currentStreak: 0,
          longestStreak: 0,
        },
        daily: [{ date: today, kills: 0, partial: false }],
      },
    ],
  });

  expect(await screen.findAllByText("0")).toHaveLength(1);
});
