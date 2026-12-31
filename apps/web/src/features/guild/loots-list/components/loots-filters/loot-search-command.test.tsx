import {
  createOrganizationTestRouter,
  createOrganizationTestWrapper,
} from "@/lib/testing/router";
import { Storage as MemoryStorage } from "happy-dom";
// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configureApiClients } from "@lootlog/client/transport";
import { getGetItemsQueryKey } from "@lootlog/client/catalog";
import { MotionGlobalConfig } from "framer-motion";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LootSearchCommand } from "./loot-search-command";
import { useLootSearchCommand } from "./use-loot-search-command";
import { createLoot } from "@/lib/testing/loot";
import type { PropsWithChildren } from "react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";

await initializeTestTranslations();

it("cancels obsolete HID lookups and can fetch again after unmounting", async () => {
  const RouterWrapper = await createOrganizationTestWrapper("/test-org");
  vi.stubGlobal("localStorage", new MemoryStorage());

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const requests: Array<{
    hid: string | null;
    resolve: (response: Response) => void;
  }> = [];

  const aborted: Array<string | null> = [];

  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.test",
      fetch: (input, options) => {
        const hid = new URL(String(input)).searchParams.get("hid");

        return new Promise<Response>((resolve, reject) => {
          requests.push({ hid, resolve });
          options?.signal?.addEventListener("abort", () => {
            aborted.push(hid);
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      },
    },
  });

  const wrapper = ({ children }: PropsWithChildren) => (
    <RouterWrapper>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </RouterWrapper>
  );

  const mount = () =>
    renderHook(
      () => useLootSearchCommand({ open: true, onOpenChange: () => {} }),
      { wrapper },
    );

  const lootResponse = (hid: string) => {
    const loot = createLoot();

    return Response.json({
      items: [{ ...loot, items: loot.items.map((item) => ({ ...item, hid })) }],
      nextCursor: null,
    });
  };

  try {
    const first = mount();
    act(() => first.result.current.setSearchQuery("ITEM#old.tempest"));
    await waitFor(() =>
      expect(requests.map(({ hid }) => hid)).toEqual(["old"]),
    );

    act(() => first.result.current.setSearchQuery("ITEM#current.tempest"));
    await waitFor(() => expect(aborted).toEqual(["old"]));
    await waitFor(() => expect(requests).toHaveLength(2));
    requests[1]?.resolve(lootResponse("current"));
    await waitFor(() =>
      expect(first.result.current.hidItem?.hid).toBe("current"),
    );
    act(() => first.result.current.setSearchQuery("ITEM#pending.tempest"));
    await waitFor(() => expect(requests).toHaveLength(3));
    first.unmount();
    await waitFor(() => expect(aborted).toEqual(["old", "pending"]));

    const second = mount();
    act(() => second.result.current.setSearchQuery("ITEM#pending.tempest"));
    await waitFor(() => expect(requests).toHaveLength(4));
    requests[3]?.resolve(lootResponse("pending"));
    await waitFor(() =>
      expect(second.result.current.hidItem?.hid).toBe("pending"),
    );
    expect(second.result.current.isHidError).toBe(false);
  } finally {
    cleanup();
    client.clear();
    restore();
  }
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LootSearchCommand search failures", () => {
  it.each([false, true])(
    "shows a service outage instead of no results (cached results: %s)",
    async (withCachedResults) => {
      const RouterWrapper = await createOrganizationTestWrapper("/test-org");
      const storage = new MemoryStorage();
      storage.setItem(
        "lootlog:guild:test-org:world",
        JSON.stringify("test-world"),
      );
      vi.stubGlobal("localStorage", storage);

      const client = new QueryClient({
        defaultOptions: { queries: { retry: false, gcTime: 0 } },
      });

      const restore = configureApiClients({
        catalog: { baseUrl: "https://catalog.test" },
        search: { baseUrl: "https://search.test" },
      });

      const fetch = vi.fn(async () =>
        Response.json(
          { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" },
          { status: 503 },
        ),
      );

      vi.stubGlobal("fetch", fetch);

      if (withCachedResults) {
        client.setQueryData(
          getGetItemsQueryKey({ search: "smok", limit: 10 }),
          {
            hits: [
              {
                id: 1,
                name: "Nieaktualny wynik",
                icon: "",
                stat: "",
                rarity: null,
                type: null,
                lvl: 1,
                droppedBy: [],
                revisions: [],
                elasticLevel: false,
                event: false,
                retired: false,
              },
            ],
            estimatedTotalHits: 1,
          },
        );
      }

      const previousSkipAnimations = MotionGlobalConfig.skipAnimations;

      try {
        MotionGlobalConfig.skipAnimations = true;
        render(
          <RouterWrapper>
            <QueryClientProvider client={client}>
              <LootSearchCommand open onOpenChange={() => {}} />
            </QueryClientProvider>
          </RouterWrapper>,
        );
        fireEvent.change(
          screen.getByPlaceholderText("loots.searchCommand.placeholder"),
          { target: { value: "smok" } },
        );
        await waitFor(() =>
          expect(
            client.getQueryState(
              getGetItemsQueryKey({
                search: "smok",
                limit: 10,
              }),
            )?.status,
          ).toBe("error"),
        );
        await waitFor(
          () =>
            expect(screen.getByRole("alert").textContent).toContain(
              "common.searchUnavailable",
            ),
          { timeout: 3000 },
        );
        expect(fetch).toHaveBeenCalled();
        expect(screen.queryByText("loots.searchCommand.noResults")).toBeNull();
        expect(screen.queryByText("Nieaktualny wynik")).toBeNull();
      } finally {
        cleanup();
        client.clear();
        restore();
        MotionGlobalConfig.skipAnimations = previousSkipAnimations;
      }
    },
  );
});

describe("LootSearchCommand direct loot search", () => {
  const renderPalette = async (search = "") => {
    const storage = new MemoryStorage();
    storage.setItem(
      "lootlog:guild:test-org:world",
      JSON.stringify("test-world"),
    );
    vi.stubGlobal("localStorage", storage);

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });

    const router = createOrganizationTestRouter(
      <QueryClientProvider client={client}>
        <LootSearchCommand open onOpenChange={() => {}} />
      </QueryClientProvider>,
      `/test-org${search}`,
    );

    await router.load();
    render(<RouterProvider router={router} />);

    const searchParams = () =>
      new URLSearchParams(router.state.location.searchStr);

    return { client, searchParams };
  };

  it("sends the typed term to the loot list instead of a resolved name", async () => {
    const previousSkipAnimations = MotionGlobalConfig.skipAnimations;
    let client: QueryClient | undefined;

    try {
      MotionGlobalConfig.skipAnimations = true;
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json({ npcs: [], players: [], items: [] })),
      );
      const palette = await renderPalette();
      client = palette.client;

      fireEvent.change(
        screen.getByPlaceholderText("loots.searchCommand.placeholder"),
        { target: { value: "  Zbojca Gorski  " } },
      );

      const action = await screen.findByText(
        "loots.searchCommand.directSearch",
      );

      fireEvent.click(action);

      await waitFor(() =>
        expect(palette.searchParams().get("search")).toBe("Zbojca Gorski"),
      );
      expect(palette.searchParams().get("npcs")).toBeNull();
      expect(palette.searchParams().get("itemNames")).toBeNull();
    } finally {
      cleanup();
      client?.clear();
      MotionGlobalConfig.skipAnimations = previousSkipAnimations;
    }
  });

  it("shows an active term and clears it", async () => {
    const previousSkipAnimations = MotionGlobalConfig.skipAnimations;
    let client: QueryClient | undefined;

    try {
      MotionGlobalConfig.skipAnimations = true;
      const palette = await renderPalette("?search=Zbojca");
      client = palette.client;

      expect(
        screen.getByText("loots.searchCommand.directSearchActive"),
      ).toBeTruthy();

      fireEvent.click(
        screen.getByText("loots.searchCommand.directSearchClear"),
      );

      await waitFor(() =>
        expect(palette.searchParams().get("search")).toBeNull(),
      );
    } finally {
      cleanup();
      client?.clear();
      MotionGlobalConfig.skipAnimations = previousSkipAnimations;
    }
  });
});

describe("LootSearchCommand as the Organization search", () => {
  it("opens the loot list with the chosen filter from another page", async () => {
    vi.stubGlobal("localStorage", new MemoryStorage());
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ npcs: [], players: [], items: [] })),
    );

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });

    const root = createRootRoute();

    const organization = createRoute({
      getParentRoute: () => root,
      path: "$guildId",
      component: Outlet,
    });

    const lootList = createRoute({
      getParentRoute: () => organization,
      path: "/",
    });

    const timers = createRoute({
      getParentRoute: () => organization,
      path: "timers",
      component: () => (
        <QueryClientProvider client={client}>
          <LootSearchCommand open onOpenChange={() => {}} />
        </QueryClientProvider>
      ),
    });

    const router = createRouter({
      routeTree: root.addChildren([
        organization.addChildren([lootList, timers]),
      ]),
      history: createMemoryHistory({ initialEntries: ["/test-org/timers"] }),
    });

    const previousSkipAnimations = MotionGlobalConfig.skipAnimations;

    try {
      MotionGlobalConfig.skipAnimations = true;
      await router.load();
      render(<RouterProvider router={router} />);

      fireEvent.change(
        await screen.findByPlaceholderText("loots.searchCommand.placeholder"),
        { target: { value: "Zbojca Gorski" } },
      );
      fireEvent.click(
        await screen.findByText("loots.searchCommand.directSearch"),
      );

      await waitFor(() =>
        expect(router.state.location.pathname).toBe("/test-org"),
      );
      expect(
        new URLSearchParams(router.state.location.searchStr).get("search"),
      ).toBe("Zbojca Gorski");
    } finally {
      cleanup();
      client.clear();
      MotionGlobalConfig.skipAnimations = previousSkipAnimations;
    }
  });

  it("offers only pages to a member who cannot read loots", async () => {
    const RouterWrapper = await createOrganizationTestWrapper("/test-org");
    vi.stubGlobal("localStorage", new MemoryStorage());

    const fetch = vi.fn(async () =>
      Response.json({ npcs: [], players: [], items: [] }),
    );

    vi.stubGlobal("fetch", fetch);

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });

    const previousSkipAnimations = MotionGlobalConfig.skipAnimations;

    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
    });

    try {
      MotionGlobalConfig.skipAnimations = true;
      render(
        <RouterWrapper>
          <QueryClientProvider client={client}>
            <LootSearchCommand
              open
              onOpenChange={() => {}}
              canSearchLoots={false}
              pages={[
                {
                  id: "organization-timers",
                  label: "Timery",
                  href: "/test-org/timers",
                },
              ]}
            />
          </QueryClientProvider>
        </RouterWrapper>,
      );

      const input = screen.getByPlaceholderText(
        "loots.searchCommand.placeholder",
      );

      fireEvent.change(input, { target: { value: "ITEM#1.tempest" } });
      expect(
        await screen.findByText("loots.searchCommand.noResults"),
      ).toBeTruthy();
      expect(screen.queryByText("loots.searchCommand.directSearch")).toBeNull();

      fireEvent.change(input, { target: { value: "tim" } });
      expect(await screen.findByText("Timery")).toBeTruthy();

      await act(() => vi.runOnlyPendingTimersAsync());
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
      cleanup();
      client.clear();
      MotionGlobalConfig.skipAnimations = previousSkipAnimations;
    }
  });
});
