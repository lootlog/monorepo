// @vitest-environment happy-dom
import { Capability } from "@lootlog/schema/permissions";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import {
  createTestAccessPolicy,
  createTestGateway,
} from "@/lib/testing/gateway";
import { getListSpotReservationsQueryKey } from "@lootlog/client/main";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { configureApiClients } from "@lootlog/client/transport";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  act,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "@lootlog/ui/components/sonner";
import { createTopBarSlots } from "@/lib/testing/top-bar-slots";
import { createSpot } from "../reservation-spot.fixture";
import { ReservationsSchedule } from "./reservations-schedule";

await initializeTestTranslations();

const now = new Date(2026, 0, 1, 12, 7, 30);

const settings = {
  reservationActiveLimitPerSpot: 3,
  reservationMaxAdvanceDays: 7,
  reservationMaxDurationMinutes: 180,
  reservationMinDurationMinutes: 30,
  reservationTimeGranularityMinutes: 15,
};

const interval = (startsAt: Date, endsAt: Date, isCurrent = true, id = 1) => ({
  id,
  spotId: "driady",
  spotName: "Driady",
  startsAt: startsAt.toISOString(),
  endsAt: endsAt.toISOString(),
  createdAt: now.toISOString(),
  comment: null,
  sourceOrganization: {
    isCurrent,
    name: "Organization",
    iconUrl: null,
    calendarPath: "/guild-1/reservations/driady",
  },
  author: { userId: null, displayName: "Cached author", avatarUrl: null },
  isMine: true,
  canEdit: true,
  canCancel: true,
  reminderMinutesBefore: null,
  editingConstraints: settings,
});

let restoreClient = () => {};

let client: QueryClient;

const nativeMatchMedia = window.matchMedia.bind(window);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  vi.stubGlobal("matchMedia", (query: string) => {
    const result = nativeMatchMedia(query);
    Object.defineProperty(result, "matches", { value: true });

    return result;
  });
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  client?.clear();
  restoreClient();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type CalendarItems = ReturnType<typeof interval>[];

const renderSchedule = async (
  availability: (request: Request) => Promise<CalendarItems | Response>,
  calendarItems: CalendarItems = [],
  laterCalendar?: (request: Request) => Promise<CalendarItems | Response>,
  routeGuildId = "guild-1",
) => {
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: Infinity },
    },
  });
  client.setQueryData(sessionQueryOptions.queryKey, {
    data: null,
    error: null,
  });
  restoreClient = configureApiClients({
    main: { baseUrl: "https://api.test" },
  });
  const requests: URL[] = [];
  const writes: string[] = [];
  let calendarRequests = 0;
  vi.stubGlobal(
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);

      if (request.method === "POST") {
        writes.push(await request.text());

        return Response.json(
          interval(new Date(2026, 0, 1, 13), new Date(2026, 0, 1, 13, 30)),
        );
      }

      if (url.pathname.endsWith("/reservation-spots/driady/reservations")) {
        requests.push(url);

        const from = url.searchParams.get("from");
        const to = url.searchParams.get("to");

        const isAvailability =
          from === new Date(2026, 0, 1, 12, 15).toISOString();

        if (!isAvailability) calendarRequests += 1;

        const refresh = calendarRequests > 1 ? laterCalendar : undefined;
        const read = isAvailability ? availability : refresh;

        const items = read ? await read(request) : calendarItems;

        if (items instanceof Response) return items;

        return Response.json({ items, window: { from, to } });
      }

      if (url.pathname === `/guilds/${routeGuildId}`)
        return Response.json({
          id: "guild-1",
          name: "Organization",
          ownerId: "owner",
          publicStatsCardEnabled: false,
          lootDrawExcludedNpcTypes: [],
          ...settings,
        });

      if (url.pathname.endsWith("/reservation-spots"))
        return Response.json([createSpot("driady", { name: "Driady" })]);

      if (url.pathname === `/guilds/${routeGuildId}/permissions`)
        return Response.json([
          Capability.LOOTLOG_RESERVATIONS_READ,
          Capability.LOOTLOG_RESERVATIONS_WRITE,
        ]);

      return Response.json([]);
    },
  );
  const root = createRootRoute();

  const authenticated = createRoute({
    getParentRoute: () => root,
    id: "_authenticated",
  });

  const guild = createRoute({
    getParentRoute: () => authenticated,
    path: "$guildId",
  });

  const reservations = createRoute({
    getParentRoute: () => guild,
    path: "reservations",
  });

  const { TopBarSlots } = createTopBarSlots();

  const route = createRoute({
    getParentRoute: () => reservations,
    path: "$reservationId",
    component: () => (
      <TopBarSlots>
        <ReservationsSchedule />
      </TopBarSlots>
    ),
  });

  const router = createRouter({
    routeTree: root.addChildren([
      authenticated.addChildren([
        guild.addChildren([reservations.addChildren([route])]),
      ]),
    ]),
    history: createMemoryHistory({
      initialEntries: [`/${routeGuildId}/reservations/driady`],
    }),
  });

  await router.load();
  const gateway = createTestGateway();
  gateway.request.mockResolvedValue(undefined);
  const GatewayWrapper = gateway.wrapper;
  render(
    <QueryClientProvider client={client}>
      <GatewayWrapper>
        <RouterProvider router={router} />
        <Toaster />
      </GatewayWrapper>
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "Driady" });
  await waitFor(() => expect(requests.length).toBeGreaterThan(0));

  return { requests, writes, gateway };
};

const action = () =>
  screen.getByRole<HTMLButtonElement>("button", {
    name: "reservations.schedule.header.findNearestSlot",
  });

const swipe = async (direction: -1 | 1) => {
  const grid = document.querySelector(
    '[data-slot="mobile-day-current"] > .relative',
  );

  const surface = document.querySelector(
    '[data-slot="mobile-day-swipe-surface"]',
  );

  if (!(grid instanceof HTMLDivElement) || !(surface instanceof HTMLDivElement))
    throw new Error("Mobile schedule missing");
  vi.spyOn(surface, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 390, 800),
  );
  const frozenNow = Date.now();
  vi.useFakeTimers({
    now: frozenNow,
    toFake: ["Date", "setTimeout", "clearTimeout"],
  });
  fireEvent.touchStart(grid, {
    touches: [{ clientX: 200, clientY: 400, identifier: 1 }],
  });
  fireEvent.touchMove(grid, {
    touches: [{ clientX: 200 - direction * 100, clientY: 401, identifier: 1 }],
  });
  fireEvent.touchEnd(grid, {
    changedTouches: [
      { clientX: 200 - direction * 100, clientY: 401, identifier: 1 },
    ],
    touches: [],
  });
  await act(() => vi.advanceTimersByTimeAsync(0));
  vi.useFakeTimers({ now: frozenNow, toFake: ["Date"] });
};

describe("ReservationsSchedule nearest free slot", () => {
  it("ignores partner reservations while finding the nearest local range", async () => {
    const { requests, writes } = await renderSchedule(async () => [
      interval(new Date(2026, 0, 1, 12), new Date(2026, 0, 2, 9), false, 2),
      interval(new Date(2026, 0, 1, 12, 30), new Date(2026, 0, 1, 13)),
    ]);

    fireEvent.click(action());
    await screen.findByRole("dialog");
    expect(requests[requests.length - 1]?.searchParams.get("from")).toBe(
      new Date(2026, 0, 1, 12, 15).toISOString(),
    );
    expect(requests[requests.length - 1]?.searchParams.get("to")).toBe(
      new Date(2026, 0, 8, 12, 30).toISOString(),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "reservations.schedule.dialog.submit",
      }),
    );
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(JSON.parse(writes[0] ?? "")).toMatchObject({
      startsAt: new Date(2026, 0, 1, 13).toISOString(),
      endsAt: new Date(2026, 0, 1, 13, 30).toISOString(),
    });
  });
  it("shows distinct feedback for no availability and request failures", async () => {
    let count = 0;
    await renderSchedule(async () =>
      ++count === 1
        ? [interval(now, new Date(2026, 0, 8, 13))]
        : Response.json({ message: "offline" }, { status: 503 }),
    );
    fireEvent.click(action());
    await screen.findByText(
      "reservations.schedule.nearestFreeSlot.unavailable",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(action());
    await screen.findByText("reservations.schedule.nearestFreeSlot.error");
  });
  it("prevents duplicate availability requests while one is pending", async () => {
    let resolveRequest: ((response: CalendarItems) => void) | undefined;
    let count = 0;
    await renderSchedule(() => {
      count += 1;

      return new Promise<CalendarItems | Response>((resolve) => {
        resolveRequest = resolve;
      });
    });
    const button = action();
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(count).toBe(1));
    expect(button.disabled).toBe(true);
    resolveRequest?.([]);
    await screen.findByRole("dialog");
    expect(button.disabled).toBe(false);
  });
  it("moves exactly one day on swipe and keeps prior week data available", async () => {
    const { requests } = await renderSchedule(async () => []);

    const navigation = () =>
      document.querySelector('[data-slot="schedule-date-navigation"]')
        ?.textContent;

    const original = navigation();
    await swipe(1);
    expect(navigation()).toContain("2 sty");
    await swipe(-1);
    expect(navigation()).toBe(original);
    expect(requests).toHaveLength(1);
  });
  it("requests the adjacent week and keeps cached reservations until it arrives", async () => {
    let completeNextWeek: ((response: CalendarItems) => void) | undefined;

    const { requests } = await renderSchedule(
      async () => [],
      [interval(new Date(2026, 0, 5, 10), new Date(2026, 0, 5, 11))],
      () =>
        new Promise<CalendarItems | Response>((resolve) => {
          completeNextWeek = resolve;
        }),
    );

    await swipe(1);
    await swipe(1);
    await swipe(1);
    await swipe(1);
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]?.searchParams.get("from")).toBe(
      new Date(2026, 0, 4).toISOString(),
    );
    expect(requests[1]?.searchParams.get("to")).toBe(
      new Date(2026, 0, 13).toISOString(),
    );
    expect(screen.getAllByText("Cached author").length).toBeGreaterThan(0);
    completeNextWeek?.([]);
    await waitFor(() =>
      expect(screen.queryAllByText("Cached author")).toHaveLength(0),
    );
  });
});

it.each(["guild-1", "organization-alias"])(
  "reconciles only authorized calendar changes and rejoin on %s",
  async (routeGuildId) => {
    let revision = 1;

    const response = () => [
      interval(
        new Date(2026, 0, 1, 13),
        new Date(2026, 0, 1, 14),
        true,
        revision,
      ),
    ];

    const { requests, gateway } = await renderSchedule(
      async () => response(),
      [interval(new Date(2026, 0, 1, 13), new Date(2026, 0, 1, 14))],
      async () => response(),
      routeGuildId,
    );

    const initialRequests = requests.length;

    const changed = (
      audienceGuildIds: string[],
      spotId: string | null = null,
    ) =>
      gateway.deliver({
        v: 1,
        type: "reservation.changed",
        data: {
          version: 2,
          action: "sharing-changed",
          sourceGuildId: "partner",
          audienceGuildIds,
          reservationId: null,
          spotId,
        },
      });

    act(() => {
      changed(["other"]);
      changed(["guild-1"], "other-spot");
    });
    expect(client.isFetching()).toBe(0);
    expect(requests).toHaveLength(initialRequests);

    revision = 2;
    act(() => changed(["guild-1", "partner"]));

    const latestIds = () =>
      client
        .getQueriesData<{ items: { id: number }[] }>({
          queryKey: getListSpotReservationsQueryKey({
            guildId: routeGuildId,
            spotId: "driady",
          }),
        })
        .flatMap(([, data]) => data?.items.map(({ id }) => id) ?? []);

    await waitFor(() => expect(latestIds()).toEqual([2]));
    expect(requests).toHaveLength(initialRequests + 1);

    revision = 3;
    act(() =>
      gateway.deliver({
        v: 1,
        type: "reservation.created",
        data: {
          organizationId: "guild-1",
          payload: {
            guildId: "guild-1",
            reservation: {
              id: 3,
              reservationId: "driady",
              createdDate: "2026-01-01T00:00:00.000Z",
              fromDate: "2026-01-01T00:00:00.000Z",
              toDate: "2026-01-01T01:00:00.000Z",
              createdBy: "discord-1",
            },
          },
        },
      }),
    );
    await waitFor(() => expect(latestIds()).toEqual([3]));

    revision = 4;
    act(() => {
      gateway.setConnectionState("disconnected");
      gateway.setConnectionState("connected");
      gateway.deliver({
        v: 1,
        type: "session.joined",
        data: {
          connectionId: "reconnected",
          organizationIds: ["guild-1"],
          subscriptionScopes: [],
          accessPolicy: createTestAccessPolicy(["guild-1"]),
        },
      });
    });
    await waitFor(() => expect(latestIds()).toEqual([4]));
  },
);
