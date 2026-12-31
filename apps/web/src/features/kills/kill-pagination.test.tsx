// @vitest-environment happy-dom

import { MemberStatsPage } from "@/features/guild/stats/member-stats-page";
import { KillsPage } from "@/features/user/kills/kills";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import { queryClient } from "@/lib/query-client";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { createTestSession } from "@/lib/testing/session";
import { configureApiClients } from "@lootlog/client/transport";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, onTestFinished } from "vitest";

await initializeTestTranslations();

afterEach(cleanup);

const killsPage = (personal: boolean, second: boolean) => {
  const page = { total: 45, nextCursor: second ? null : "page-two" };

  const npcs = [
    {
      npcId: second ? 2 : 1,
      npcName: second ? "Frank" : "Kic",
      npcType: "HERO",
      npcLvl: 50,
      npcProf: null,
      npcIcon: null,
      totalKills: 10,
    },
  ];

  return Response.json(
    personal
      ? { ...page, items: npcs }
      : {
          ...page,
          member: { id: 1, name: "Anna", userId: "123", avatar: null },
          overview: null,
          npcs,
        },
  );
};

it.each([
  { path: "@me/kills", entry: "/@me/kills", component: KillsPage },
  {
    path: "$guildId/stats/members/$memberId",
    entry: "/one/stats/members/1",
    component: MemberStatsPage,
  },
])(
  "does not reuse a pending cursor and retries the failed page at $path",
  async ({ path, entry, component }) => {
    const root = createRootRoute();

    const authenticated = createRoute({
      getParentRoute: () => root,
      id: "_authenticated",
    });

    const route = createRoute({
      getParentRoute: () => authenticated,
      path,
      component,
    });

    const router = createRouter({
      routeTree: root.addChildren([authenticated.addChildren([route])]),
      history: createMemoryHistory({ initialEntries: [entry] }),
    });

    const client = new QueryClient({
      defaultOptions: {
        queries: { ...queryClient.getDefaultOptions().queries, retry: false },
      },
    });

    client.setQueryData(sessionQueryOptions.queryKey, {
      data: createTestSession("one", "123"),
      error: null,
    });
    onTestFinished(() => client.clear());

    let failRequest: (() => void) | undefined;

    const pending = new Promise<Response>((resolve) => {
      failRequest = () => resolve(Response.json({}, { status: 503 }));
    });

    let retry = false;
    onTestFinished(
      configureApiClients({
        main: {
          baseUrl: "https://api.test",
          fetch: async (input) => {
            const url = new URL(input instanceof Request ? input.url : input);

            if (url.pathname.endsWith("/stats/kills"))
              return Response.json({ totalKills: 45, worlds: [] });

            if (url.pathname.endsWith("/references")) return Response.json([]);
            const second = url.searchParams.get("cursor") === "page-two";

            if (second && !retry) {
              retry = true;

              return pending;
            }

            return killsPage(url.pathname.endsWith("/npcs"), second);
          },
        },
      }),
    );

    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await screen.findByText("Kic");
    const next = { name: "common.pagination.nextPage" };
    fireEvent.click(screen.getByRole("button", next));
    expect(
      screen.queryByRole<HTMLButtonElement>("button", next)?.disabled,
    ).not.toBe(false);

    failRequest?.();
    fireEvent.click(
      await screen.findByRole("button", { name: "common.actions.retry" }),
    );
    await screen.findByText("Frank");
    fireEvent.click(
      screen.getByRole("button", { name: "common.pagination.previousPage" }),
    );
    await screen.findByText("Kic");
  },
);
