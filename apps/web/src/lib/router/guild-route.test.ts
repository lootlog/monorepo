// @vitest-environment happy-dom
import { QueryClient } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { configureApiClients } from "@lootlog/client/transport";
import { afterEach, expect, it, vi } from "vitest";
import type { RouterContext } from "@/App";
import { loadGuildRoute } from "./guild-loader";

afterEach(() => vi.unstubAllGlobals());

it("finishes guild navigation with an error after bounded lookup retries", async () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 2, retryDelay: 0 } },
  });

  const restore = configureApiClients({
    main: { baseUrl: "https://api.test" },
  });

  let guildRequests = 0;

  vi.stubGlobal("fetch", async (input: string | URL | Request) => {
    const path = new URL(input instanceof Request ? input.url : input).pathname;

    if (path === "/guilds/42") {
      guildRequests++;

      return Response.json({ message: "Unavailable" }, { status: 503 });
    }

    return Response.json(path.endsWith("/permissions") ? [] : { active: true });
  });

  const root = createRootRouteWithContext<RouterContext>()({});

  const route = createRoute({
    getParentRoute: () => root,
    path: "/$guildId",
    loader: loadGuildRoute,
  });

  const router = createRouter({
    routeTree: root.addChildren([route]),
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  try {
    void router.navigate({ href: "/42" });
    await vi.waitFor(() => {
      expect(
        router.state.matches[router.state.matches.length - 1]?.status,
      ).toBe("error");
    });
    expect(guildRequests).toBe(3);
  } finally {
    queryClient.clear();
    restore();
  }
});
