// @vitest-environment happy-dom
import { Storage as MemoryStorage } from "happy-dom";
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
  createControlledPromise,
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

await initializeTestTranslations({
  "reservations.schedule.infoDialog.values.minutes": "{{minutes}} min",
});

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
  vi.stubGlobal("localStorage", new MemoryStorage());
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
    data: {
      user: {
        id: "user-viewer",
        discordId: "discord-1",
        name: "Viewer",
        email: "viewer@example.test",
        emailVerified: true,
        createdAt: new Date(0),
        updatedAt: new Date(0),
      },
      session: {
        id: "session-1",
        userId: "user-viewer",
        token: "fixture-token",
        expiresAt: new Date("2099-01-01"),
        createdAt: new Date(0),
        updatedAt: new Date(0),
      },
    },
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

      if (/\/reservation-spots\/[^/]+\/reservations$/.test(url.pathname)) {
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
        return Response.json([
          createSpot("driady", { name: "Driady" }),
          createSpot("widma", { name: "Widma" }),
        ]);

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

  return { requests, writes, gateway, router };
};

const openSlotSearch = async () => {
  fireEvent.click(
    screen.getByRole("button", {
      name: "reservations.schedule.header.more",
    }),
  );
  fireEvent.click(
    await screen.findByRole("menuitem", {
      name: "reservations.schedule.header.findNearestSlot",
    }),
  );
};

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
  it("prefills Add with the earliest full slot despite an empty calendar and a partner booking", async () => {
    const { writes } = await renderSchedule(async () => [
      interval(new Date(2026, 0, 1, 12), new Date(2026, 0, 1, 15), false, 2),
      interval(new Date(2026, 0, 1, 12, 30), new Date(2026, 0, 1, 13, 7)),
    ]);

    fireEvent.click(
      await screen.findByRole("button", {
        name: "reservations.schedule.header.addReservation",
      }),
    );

    const submit = await screen.findByRole("button", {
      name: "reservations.schedule.dialog.submit",
    });

    expect(writes).toHaveLength(0);
    fireEvent.click(submit);
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(JSON.parse(writes[0] ?? "")).toMatchObject({
      startsAt: new Date(2026, 0, 1, 13, 15).toISOString(),
      endsAt: new Date(2026, 0, 1, 13, 45).toISOString(),
    });
  });

  it.each(["error", "fullyBooked"])(
    "keeps Add editable without a default when availability is %s",
    async (reason) => {
      await renderSchedule(async () =>
        reason === "error"
          ? Response.json({}, { status: 503 })
          : [interval(now, new Date(2026, 0, 8, 13))],
      );
      fireEvent.click(
        await screen.findByRole("button", {
          name: "reservations.schedule.header.addReservation",
        }),
      );

      const submit = await screen.findByRole("button", {
        name: "reservations.schedule.dialog.submit",
      });

      expect(submit.hasAttribute("disabled")).toBe(true);
      expect(
        screen.getByText(`reservations.schedule.nearestFreeSlot.${reason}`),
      ).toBeTruthy();
    },
  );

  it("filters local availability by weekday and submits only the selected Sunday evening", async () => {
    const { requests, writes } = await renderSchedule(async () => [
      interval(new Date(2026, 0, 1, 12), new Date(2026, 0, 2, 9), false, 2),
      interval(new Date(2026, 0, 1, 12, 30), new Date(2026, 0, 1, 13)),
    ]);

    await openSlotSearch();
    await screen.findByRole("button", { name: /czwartek.*13:00.*15:00/i });
    expect(requests[requests.length - 1]?.searchParams.get("from")).toBe(
      new Date(2026, 0, 1, 12, 15).toISOString(),
    );
    expect(requests[requests.length - 1]?.searchParams.get("to")).toBe(
      new Date(2026, 0, 8, 15).toISOString(),
    );
    fireEvent.click(screen.getByRole("button", { name: "90 min" }));
    fireEvent.click(
      screen.getByRole("button", { name: /nearestFreeSlot.evening/ }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /nearestFreeSlot.weekend/ }),
    );
    expect(
      screen.queryByRole("button", { name: /czwartek.*18:00/i }),
    ).toBeNull();
    await screen.findByRole("button", { name: /sobota.*18:00.*19:30/i });
    fireEvent.click(screen.getByRole("button", { name: /^sobota$/i }));
    expect(screen.queryByRole("button", { name: /sobota.*18:00/i })).toBeNull();
    fireEvent.click(
      await screen.findByRole("button", { name: /niedziela.*18:00.*19:30/i }),
    );
    expect(requests).toHaveLength(2);
    expect(writes).toHaveLength(0);
    fireEvent.click(
      await screen.findByRole("button", {
        name: "reservations.schedule.dialog.submit",
      }),
    );
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(JSON.parse(writes[0] ?? "")).toMatchObject({
      startsAt: new Date(2026, 0, 4, 18).toISOString(),
      endsAt: new Date(2026, 0, 4, 19, 30).toISOString(),
    });
  });
  it("restores filters after reopening but refreshes availability and lets the player reset them", async () => {
    let booked = false;
    await renderSchedule(async () =>
      booked
        ? [interval(new Date(2026, 0, 4, 18), new Date(2026, 0, 4, 20))]
        : [],
    );
    await openSlotSearch();
    fireEvent.click(await screen.findByRole("button", { name: "90 min" }));
    fireEvent.click(screen.getByRole("button", { name: /^niedziela$/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /nearestFreeSlot.evening/ }),
    );
    await screen.findByRole("button", { name: /niedziela.*18:00.*19:30/i });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    booked = true;
    await openSlotSearch();
    await screen.findByRole("button", { name: /niedziela.*20:00.*21:30/i });
    expect(
      screen.queryByRole("button", { name: /czwartek.*18:00/i }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: /nearestFreeSlot.reset/ }),
    );
    expect(
      screen.getByRole("button", { name: /czwartek.*12:15.*14:15/i }),
    ).toBeTruthy();
  });

  it("lets players retry a failed lookup and distinguish a fully booked calendar", async () => {
    let count = 0;
    await renderSchedule(async () =>
      ++count === 1
        ? Response.json({ message: "offline" }, { status: 503 })
        : [interval(now, new Date(2026, 0, 8, 13))],
    );
    await openSlotSearch();
    await screen.findByText("reservations.schedule.nearestFreeSlot.error");
    fireEvent.click(
      screen.getByRole("button", {
        name: "reservations.schedule.nearestFreeSlot.retry",
      }),
    );
    await screen.findByText(
      "reservations.schedule.nearestFreeSlot.unavailable",
    );
    expect(
      screen.queryByText("reservations.schedule.nearestFreeSlot.error"),
    ).toBeNull();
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
  it("removes the previous spot's reservations while loading another spot", async () => {
    const next = createControlledPromise<CalendarItems>();

    const { router } = await renderSchedule(
      async () => [],
      [interval(new Date(2026, 0, 1, 13), new Date(2026, 0, 1, 14))],
      () => next,
    );

    await screen.findAllByText("Cached author");
    await act(() =>
      router.navigate({
        to: "/$guildId/reservations/$reservationId",
        params: { guildId: "guild-1", reservationId: "widma" },
      }),
    );
    await screen.findByRole("heading", { name: "Widma" });
    expect(screen.queryAllByText("Cached author")).toHaveLength(0);
    next.resolve([]);
  });

  it("requests the adjacent week and keeps cached reservations until it arrives", async () => {
    const next = createControlledPromise<CalendarItems>();

    const { requests } = await renderSchedule(
      async () => [],
      [interval(new Date(2026, 0, 5, 10), new Date(2026, 0, 5, 11))],
      () => next,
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
    next.resolve([]);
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
    await waitFor(() => expect(latestIds()).toEqual([3]));
  },
);
