// @vitest-environment happy-dom
import { TEST_THEME_CONTEXT } from "@/lib/testing/theme-context";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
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
  getGetTimersQueryKey,
  getGetWorldsByGuildIdQueryKey,
  type TimerResponseDto,
} from "@lootlog/client/main";
import type { TimerUpdated } from "@lootlog/protocol/realtime/organization-events";
import type { UpdateTimerSettingsPayload } from "@lootlog/schema/timer-settings";
import { Capability } from "@lootlog/schema/permissions";
import { Storage as MemoryStorage } from "happy-dom";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { ThemeContext } from "@/contexts/theme-context";
import { storeGuildWorld } from "@/hooks/context/use-guild-world";
import { queryClient } from "@/lib/query-client";
import {
  createTestAccessPolicy,
  createTestGateway,
  deliverGatewayLifecycleEvent,
} from "@/lib/testing/gateway";
import { Timers } from "./timers";
import { TimersSocketSubscription } from "./timers-socket-subscription";
import "@/i18n/config";

const timer = {
  guildId: "one",
  world: "tempest",
  timerKey: "npc:1",
  npcId: 1,
  minSpawnTime: "2099-01-01T00:00:00.000Z",
  maxSpawnTime: "2099-01-01T01:00:00.000Z",
  updatedAt: "2026-09-18T00:00:00.000Z",
  wasReset: false,
  deletedAt: null,
  entranceClosesAt: null,
  npc: {
    id: 1,
    templateId: null,
    name: "Original NPC",
    prof: "w",
    lvl: 100,
    type: "ELITE2",
    location: "Map",
    wt: "20",
    icon: null,
    margonemType: "npc",
  },
} satisfies TimerUpdated;

const timersKey = getGetTimersQueryKey(
  { guildId: timer.guildId },
  { world: timer.world },
);

const member = {
  id: 3,
  userId: "user-3",
  guildId: "one",
  type: "USER",
  name: "Kaz",
  active: true,
  roles: [],
  updatedAt: timer.updatedAt,
} satisfies NonNullable<TimerResponseDto["member"]>;

beforeEach(() => {
  vi.stubGlobal("localStorage", new MemoryStorage());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mount(
  fetchTimers: (url: URL) => Promise<Response>,
  world: string | null = "tempest",
  timerSettings: UpdateTimerSettingsPayload = {},
  worldsResponse: () => Response = () => Response.json(["tempest", "pandora"]),
  {
    capabilities = [],
    subscribe = false,
    handle,
  }: {
    capabilities?: Capability[];
    subscribe?: boolean;
    handle?: (
      url: URL,
      init?: RequestInit,
    ) => Response | Promise<Response> | undefined;
  } = {},
) {
  const gateway = createTestGateway();
  gateway.request.mockResolvedValue(undefined);

  const client = new QueryClient({
    defaultOptions: {
      queries: { ...queryClient.getDefaultOptions().queries, retry: false },
    },
  });

  onTestFinished(() => client.clear());
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input, init) => {
          const url = new URL(String(input));
          const handled = handle?.(url, init);

          if (handled) return handled;

          if (url.pathname === "/users/@me/guilds/accessible")
            return Response.json([]);

          if (url.pathname.endsWith("/timers")) return fetchTimers(url);

          if (url.pathname.endsWith("/permissions"))
            return Response.json(capabilities);

          if (url.pathname.endsWith("/preferences")) {
            return Response.json({
              domains: {
                timers: {
                  effective: timerSettings,
                  layers: [],
                  sources: {},
                  schemaVersion: 1,
                },
              },
            });
          }

          return worldsResponse();
        },
      },
    }),
  );

  const root = createRootRoute();

  const route = createRoute({
    getParentRoute: () => root,
    path: "$guildId/timers",
    component: Timers,
  });

  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/one/timers"] }),
  });

  const tree = (
    <QueryClientProvider client={client}>
      <ThemeContext value={TEST_THEME_CONTEXT}>
        {subscribe && <TimersSocketSubscription />}
        <RouterProvider router={router} />
      </ThemeContext>
    </QueryClientProvider>
  );

  storeGuildWorld("one", world);
  await router.load();
  render(tree, { wrapper: gateway.wrapper });

  return {
    client,
    gateway,
    router,
    changeWorld: (world: string) => storeGuildWorld("one", world),
  };
}

function pendingResponse() {
  let resolve: (response: Response) => void = () => undefined;

  const promise = new Promise<Response>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

it.each(["world", "organization"])(
  "does not show previous %s timers while the new scope loads",
  async (scope) => {
    const pending = pendingResponse();

    const fetchTimers = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(Response.json([timer]))
      .mockReturnValueOnce(pending.promise);

    const { router, changeWorld } = await mount(fetchTimers);
    await screen.findByText("Original NPC");

    await act(async () => {
      if (scope === "world") changeWorld("pandora");
      else {
        storeGuildWorld("two", "tempest");
        await router.navigate({
          to: "/$guildId/timers",
          params: { guildId: "two" },
        });
      }
    });
    await waitFor(() => expect(fetchTimers).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("Original NPC")).toBeNull();

    await act(async () => {
      pending.resolve(
        Response.json([{ ...timer, npc: { ...timer.npc, name: "New NPC" } }]),
      );
    });
    await screen.findByText("New NPC");
  },
);

it("recovers from initial and background failures without losing the last loaded timers", async () => {
  const fetchTimers = vi
    .fn<() => Promise<Response>>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json([timer]))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json([{ ...timer, npc: { ...timer.npc, name: "Updated NPC" } }]),
    );

  const { client } = await mount(fetchTimers);
  await screen.findByText("Nie udało się wczytać timerów.");
  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
  await screen.findByText("Original NPC");
  expect(screen.queryByRole("alert")).toBeNull();

  await act(async () => {
    await client.invalidateQueries({ queryKey: timersKey });
  });
  await screen.findByRole("alert");
  expect(screen.getByText("Original NPC")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
  await screen.findByText("Updated NPC");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByText("Original NPC")).toBeNull();
});

it("orders timer groups by NPC type, then spawn time, preserving tied timers", async () => {
  const timers: TimerResponseDto[] = [
    {
      ...timer,
      timerKey: "late",
      npc: { ...timer.npc, id: 10, name: "Late NPC" },
      maxSpawnTime: "2099-01-01T03:00:00.000Z",
    },
    {
      ...timer,
      timerKey: "first",
      npc: { ...timer.npc, id: 11, name: "First tied NPC" },
    },
    {
      ...timer,
      timerKey: "titan",
      npc: { ...timer.npc, id: 12, name: "Titan NPC", type: "TITAN" },
      maxSpawnTime: "2099-01-01T04:00:00.000Z",
    },
    {
      ...timer,
      timerKey: "second",
      npc: { ...timer.npc, id: 13, name: "Second tied NPC" },
    },
  ];

  await mount(async () => Response.json(timers));
  await screen.findByText("Titan NPC");
  expect(
    screen
      .getAllByText(/^(Late|First tied|Titan|Second tied) NPC$/)
      .map((element) => element.textContent),
  ).toEqual(["Titan NPC", "First tied NPC", "Second tied NPC", "Late NPC"]);
});

it("shows the remaining timers when the search empties the chosen group", async () => {
  await mount(async () =>
    Response.json([
      {
        ...timer,
        timerKey: "titan",
        npc: { ...timer.npc, id: 20, name: "Titan NPC", type: "TITAN" },
      },
      { ...timer, timerKey: "elite", npc: { ...timer.npc, id: 21 } },
    ]),
  );
  await screen.findByText("Titan NPC");

  fireEvent.click(screen.getByRole("combobox", { name: "Grupy timerów" }));
  fireEvent.click(await screen.findByRole("option", { name: /Tytan/ }));
  expect(screen.queryByText("Original NPC")).toBeNull();

  fireEvent.change(screen.getByRole("searchbox", { name: /filtruj timery/i }), {
    target: { value: "Original" },
  });
  await screen.findByText("Original NPC");
});

it("reads every world one at a time when the Organization shows all worlds", async () => {
  const fetchTimers = vi.fn(async (url: URL) => {
    const world = url.searchParams.get("world") ?? "";

    return Response.json([
      { ...timer, world, member: { ...member, name: `Member ${world}` } },
    ]);
  });

  await mount(fetchTimers, null);

  expect(await screen.findAllByText("Original NPC")).toHaveLength(2);
  expect(screen.getByText(/^Tempest/)).toBeTruthy();
  expect(screen.getByText(/^Pandora/)).toBeTruthy();
  expect(
    fetchTimers.mock.calls.map(([url]) => url.searchParams.get("world")),
  ).toEqual(["tempest", "pandora"]);
});

it("counts past the maximum and drops a timer after the player's removal delay unless pinned", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime("2026-10-14T12:00:00.000Z");
  const now = Date.now();

  const expiredTimer = (timerKey: string, name: string, maxAgoMs: number) => ({
    ...timer,
    timerKey,
    npc: { ...timer.npc, name },
    minSpawnTime: new Date(now - maxAgoMs - 60_000).toISOString(),
    maxSpawnTime: new Date(now - maxAgoMs).toISOString(),
  });

  await mount(
    async () =>
      Response.json([
        expiredTimer("overdue", "Overdue NPC", 2_000),
        expiredTimer("dropped", "Dropped NPC", 6_000),
        expiredTimer("kept", "Kept NPC", 600_000),
      ]),
    "tempest",
    {
      generalConfig: { removeTimerAfterMs: 5_000 },
      alwaysVisibleExpiredTimers: { tempest: ["kept"] },
    },
  );

  await screen.findByText("Kept NPC");
  expect(screen.getByText("Overdue NPC")).toBeTruthy();
  expect(screen.getByText("-00:00:02")).toBeTruthy();
  expect(screen.queryByText("Dropped NPC")).toBeNull();

  await act(async () => {
    await vi.advanceTimersByTimeAsync(3_000);
  });
  expect(screen.queryByText("Overdue NPC")).toBeNull();
  expect(screen.getByText("Kept NPC")).toBeTruthy();
  vi.useRealTimers();
});

it("offers a retry when the Organization's worlds cannot be read for all worlds", async () => {
  const worlds = vi
    .fn<() => Response>()
    .mockReturnValueOnce(new Response(null, { status: 503 }))
    .mockReturnValue(Response.json(["tempest"]));

  await mount(async () => Response.json([timer]), null, {}, worlds);

  fireEvent.click(
    await screen.findByRole(
      "button",
      { name: "Spróbuj ponownie" },
      { timeout: 5_000 },
    ),
  );
  expect(await screen.findByText("Original NPC")).toBeTruthy();
  expect(worlds).toHaveBeenCalledTimes(2);
});

const openTimerActions = async () =>
  fireEvent.click(
    await screen.findByRole("button", { name: "Akcje timera Original NPC" }),
  );

it.each(["intermediate", "confirmed"] as const)(
  "reconciles a reset after a list refresh (%s version)",
  async (version) => {
    const reset = {
      ...timer,
      updatedAt: "2026-09-18T00:02:00.000Z",
      wasReset: true,
    };

    let latest: TimerUpdated = timer;
    const fetchTimers = vi.fn(async () => Response.json([latest]));

    const { client } = await mount(fetchTimers, "tempest", {}, undefined, {
      capabilities: [
        Capability.LOOTLOG_TIMERS_READ,
        Capability.LOOTLOG_TIMERS_RESET,
      ],
      handle: (url) => {
        if (!url.pathname.endsWith("/reset")) return undefined;
        latest =
          version === "confirmed"
            ? reset
            : { ...timer, updatedAt: "2026-09-18T00:01:00.000Z" };

        return client.refetchQueries({ queryKey: timersKey }).then(() => {
          latest = reset;

          return Response.json(reset);
        });
      },
    });

    await openTimerActions();
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Zresetuj timer" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Zresetuj" }));

    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
      expect(client.getQueryData(timersKey)).toEqual([reset]);
    });
    expect(fetchTimers).toHaveBeenCalledTimes(version === "confirmed" ? 2 : 3);
  },
);

it("lets the timer delete permission delete a timer without offering a reset", async () => {
  const requests: string[] = [];

  const manual = {
    ...timer,
    npcId: 1234567890,
    timerKey: "1234567890:boss #1?",
  };

  await mount(
    () => Promise.resolve(Response.json([manual])),
    "tempest",
    {},
    undefined,
    {
      capabilities: [
        Capability.LOOTLOG_TIMERS_READ,
        Capability.LOOTLOG_TIMERS_DELETE,
      ],
      handle: (url, init) => {
        if (init?.method !== "DELETE") return undefined;
        requests.push(`${decodeURIComponent(url.pathname)}${url.search}`);

        return new Response(null, { status: 200 });
      },
    },
  );

  await openTimerActions();
  expect(screen.queryByRole("menuitem", { name: "Zresetuj timer" })).toBeNull();
  fireEvent.click(await screen.findByRole("menuitem", { name: "Usuń timer" }));
  fireEvent.click(await screen.findByRole("button", { name: "Usuń" }));

  await waitFor(() => expect(screen.queryByText("Original NPC")).toBeNull());
  expect(requests).toEqual([
    `/guilds/one/timers/${manual.timerKey}?world=tempest`,
  ]);
});

it("offers neither reset nor delete without the timer permissions", async () => {
  await mount(() => Promise.resolve(Response.json([timer])));

  await openTimerActions();
  await screen.findByRole("menuitem", { name: "Historia" });
  expect(screen.queryByRole("menuitem", { name: "Zresetuj timer" })).toBeNull();
  expect(screen.queryByRole("menuitem", { name: "Usuń timer" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Dodaj timer" })).toBeNull();
});

const deliverTimerThenDeletion = (
  gateway: ReturnType<typeof createTestGateway>,
  created: TimerUpdated,
) => {
  const { guildId, world, timerKey, npcId } = created;
  gateway.deliver({
    v: 1,
    type: "timer.created",
    data: { organizationId: guildId, payload: created },
  });
  gateway.deliver({
    v: 1,
    type: "timer.deleted",
    data: {
      organizationId: guildId,
      payload: { guildId, world, timerKey, npcId, routing: { tier: "base" } },
    },
  });
};

const manualTimer = {
  ...timer,
  npcId: 1000000002,
  timerKey: "1000000002:ręczny boss",
  npc: { ...timer.npc, id: 1000000002, name: "Ręczny boss", type: "NPC" },
} satisfies TimerUpdated;

async function submitManualTimer() {
  fireEvent.click(await screen.findByRole("button", { name: "Dodaj timer" }));
  const dialog = await screen.findByRole("dialog");

  fireEvent.change(within(dialog).getByRole("combobox", { name: "Potwór" }), {
    target: { value: "Ręczny boss" },
  });
  fireEvent.change(within(dialog).getByLabelText("Minimalny czas"), {
    target: { value: "1h" },
  });
  fireEvent.change(within(dialog).getByLabelText("Maksymalny czas"), {
    target: { value: "1h 30m" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Dodaj timer" }));
}

it("starts a fresh timer draft on a world change and keeps it open when the old request finishes", async () => {
  const pending = pendingResponse();

  const { changeWorld, client } = await mount(
    (url) =>
      Promise.resolve(
        Response.json(
          url.searchParams.get("world") === timer.world ? [timer] : [],
        ),
      ),
    "tempest",
    {},
    undefined,
    {
      capabilities: [Capability.LOOTLOG_TIMERS_WRITE],
      handle: (url) =>
        url.pathname.endsWith("/timers/manual") ? pending.promise : undefined,
    },
  );

  await submitManualTimer();
  await waitFor(() => expect(client.isMutating()).toBe(1));
  await act(async () => changeWorld("pandora"));

  const npcName = () =>
    within(screen.getByRole("dialog")).getByRole("combobox", {
      name: "Potwór",
    });

  expect(npcName()).toHaveProperty("value", "");
  fireEvent.change(npcName(), { target: { value: "Nowy boss" } });
  await act(async () => {
    pending.resolve(Response.json(manualTimer, { status: 201 }));
  });
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(npcName()).toHaveProperty("value", "Nowy boss");
});

it.each([false, true])(
  "adds a manual timer without undoing a later deletion (deleted: %s)",
  async (deleted) => {
    let payload: unknown;

    const { gateway, client } = await mount(
      () => Promise.resolve(Response.json([timer])),
      "tempest",
      {},
      undefined,
      {
        capabilities: [Capability.LOOTLOG_TIMERS_WRITE],
        subscribe: deleted,
        handle: (url, init) => {
          if (!url.pathname.endsWith("/timers/manual")) return undefined;
          payload = JSON.parse(String(init?.body));

          if (deleted) deliverTimerThenDeletion(gateway, manualTimer);

          return Response.json(manualTimer, { status: 201 });
        },
      },
    );

    await submitManualTimer();

    await waitFor(() => {
      expect(payload).toBeDefined();
      expect(client.isMutating()).toBe(0);
      expect(client.isFetching({ queryKey: timersKey })).toBe(0);
    });

    expect(client.getQueryData(timersKey)).toEqual(
      deleted ? [timer] : [timer, manualTimer],
    );

    if (!deleted) await screen.findByText("Ręczny boss");
    expect(payload).toEqual({
      name: "Ręczny boss",
      minSeconds: 3600,
      maxSeconds: 5400,
      world: "tempest",
    });
  },
);

const historyEntry = {
  id: 7,
  guildId: timer.guildId,
  guildName: "One",
  world: timer.world,
  timerKey: timer.timerKey,
  npcId: timer.npcId,
  npc: timer.npc,
  action: "DELETE",
  member,
  minSpawnTime: timer.minSpawnTime,
  maxSpawnTime: timer.maxSpawnTime,
  canRestore: true,
  createdAt: timer.updatedAt,
};

it("shows a timer's own history when refreshing the world list fails", async () => {
  const { client } = await mount(
    async () => Response.json([timer]),
    null,
    {},
    vi
      .fn()
      .mockReturnValueOnce(Response.json([timer.world]))
      .mockImplementation(() => Response.json({}, { status: 503 })),
    {
      handle: (url) =>
        url.pathname === "/guilds/one/timers/npc%3A1/history" &&
        url.searchParams.get("world") === timer.world
          ? Response.json([historyEntry])
          : undefined,
    },
  );

  await screen.findByText("Original NPC");
  await client.invalidateQueries({
    queryKey: getGetWorldsByGuildIdQueryKey({ guildId: timer.guildId }),
  });

  await openTimerActions();
  fireEvent.click(await screen.findByRole("menuitem", { name: "Historia" }));
  const dialog = await screen.findByRole("dialog");

  const history = await within(dialog).findByRole("list", {
    name: "Zmiany timerów",
  });

  expect(within(history).getByText(member.name)).toBeTruthy();
});

it.each(["unchanged", "restricted", "deleted"] as const)(
  "reconciles a restored timer after its state changed during the request (%s)",
  async (state) => {
    let restored = false;

    const { gateway, client } = await mount(
      () => Promise.resolve(Response.json([])),
      "tempest",
      {},
      undefined,
      {
        capabilities: [Capability.LOOTLOG_TIMERS_WRITE],
        subscribe: state === "deleted",
        handle: (url) => {
          if (url.pathname === "/timers/history")
            return Response.json([historyEntry]);

          if (url.pathname !== "/guilds/one/timers/history/7/restore")
            return undefined;

          if (state === "restricted")
            deliverGatewayLifecycleEvent(gateway, "access.updated", ["one"]);

          if (state === "deleted") deliverTimerThenDeletion(gateway, timer);
          restored = true;

          return Response.json(timer, { status: 201 });
        },
      },
    );

    gateway.deliver({
      v: 1,
      type: "session.joined",
      data: {
        connectionId: "joined",
        organizationIds: ["one"],
        subscriptionScopes: [],
        accessPolicy: createTestAccessPolicy(
          ["one"],
          [Capability.LOOTLOG_TIMERS_READ, Capability.LOOTLOG_TIMERS_WRITE],
        ),
      },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Historia" }));
    fireEvent.click(await screen.findByRole("button", { name: "Przywróć" }));

    await waitFor(() => {
      expect(restored).toBe(true);
      expect(client.isMutating()).toBe(0);
      expect(client.isFetching({ queryKey: timersKey })).toBe(0);
    });

    expect(client.getQueryData(timersKey)).toEqual(
      state === "unchanged" ? [timer] : [],
    );

    if (state === "unchanged") await screen.findByText("Original NPC");
  },
);
