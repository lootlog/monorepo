// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useParams,
} from "@tanstack/react-router";
import { getFetchLootByIdQueryKey } from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import { afterEach, expect, it, vi } from "vitest";
import "@/i18n/config";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import type { Loot } from "@/lib/loots/loot-types";
import { createTestSession } from "@/lib/testing/session";
import { createLoot } from "@/lib/testing/loot";
import { LootLikeButton } from "./loot-like-button";

afterEach(cleanup);

const keyFor = (lootId: number) =>
  getFetchLootByIdQueryKey({ guildId: "guild-1", lootId });

const lootKey = keyFor(1);

const other = { id: 7, name: "Tytan", avatar: null, userId: "other" };

const me = { id: 3, name: "Kamil", avatar: null, userId: "me" };

const likesResponse = (likes: Loot["likes"]) =>
  new Response(JSON.stringify({ likes }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

const CachedLoot = () => {
  const { id } = useParams({ strict: false });

  const { data } = useQuery<Loot>({
    queryKey: keyFor(Number(id)),
    queryFn: () => Promise.reject(new Error("Unexpected loot read")),
    enabled: false,
  });

  return data ? <LootLikeButton loot={data} /> : null;
};

const renderButton = (fetch: typeof globalThis.fetch) => {
  const restore = configureApiClients({
    main: { baseUrl: "http://api.test", fetch },
  });

  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  client.setQueryData(sessionQueryOptions.queryKey, {
    data: createTestSession("user-1", "me"),
    error: null,
  });
  client.setQueryData<Loot>(lootKey, { ...createLoot(1), likes: [other] });

  const root = createRootRoute();

  const route = createRoute({
    getParentRoute: () => root,
    path: "$guildId/$id",
    component: CachedLoot,
  });

  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/guild-1/1"] }),
  });

  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return {
    client,
    router,
    dispose: () => {
      cleanup();
      client.clear();
      restore();
    },
  };
};

const heart = () => screen.findByRole("button", { name: /^Polub/ });

it.each([
  { like: true, unlike: true },
  { like: true, unlike: false },
  { like: false, unlike: false },
])(
  "sends a quick like and unlike in order and shows the last confirmed likes (like $like, unlike $unlike)",
  async ({ like, unlike }) => {
    const answers: Array<(response: Response) => void> = [];

    const fetch = vi.fn(
      (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Promise<Response>((resolve) => answers.push(resolve)),
    );

    const { client, dispose } = renderButton(fetch);

    try {
      fireEvent.click(await heart());
      expect((await heart()).getAttribute("aria-pressed")).toBe("true");
      fireEvent.click(await heart());
      expect((await heart()).getAttribute("aria-pressed")).toBe("false");

      await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
      expect(fetch.mock.calls[0]?.[1]?.method).toBe("PUT");

      answers[0]?.(
        like ? likesResponse([other, me]) : new Response(null, { status: 503 }),
      );
      await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
      expect(fetch.mock.calls[1]?.[1]?.method).toBe("DELETE");
      expect((await heart()).getAttribute("aria-pressed")).toBe("false");

      answers[1]?.(
        unlike ? likesResponse([other]) : new Response(null, { status: 503 }),
      );
      await waitFor(() => expect(client.isMutating()).toBe(0));
      const liked = like && !unlike;
      expect(client.getQueryData<Loot>(lootKey)?.likes).toEqual(
        liked ? [other, me] : [other],
      );
      await waitFor(async () =>
        expect((await heart()).getAttribute("aria-pressed")).toBe(
          String(liked),
        ),
      );
    } finally {
      dispose();
    }
  },
);

it.each([false, true])(
  "rolls a rejected like back on the original loot (navigated away: %s)",
  async (navigate) => {
    let answer: ((response: Response) => void) | undefined;

    const { client, router, dispose } = renderButton(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );

    try {
      client.setQueryData<Loot>(keyFor(2), createLoot(2));
      fireEvent.click(await heart());
      await waitFor(() => expect(answer).toBeDefined());
      expect(client.getQueryData<Loot>(lootKey)?.likes).toHaveLength(2);

      if (navigate) {
        await act(async () => {
          router.history.push("/guild-1/2");
        });
      }

      await waitFor(async () =>
        expect((await heart()).getAttribute("aria-pressed")).toBe(
          String(!navigate),
        ),
      );

      answer?.(new Response(null, { status: 503 }));
      await waitFor(() => expect(client.isMutating()).toBe(0));
      expect(client.getQueryData<Loot>(lootKey)?.likes).toEqual([other]);
      expect(client.getQueryData<Loot>(keyFor(2))?.likes).toEqual([]);
      await waitFor(async () =>
        expect((await heart()).getAttribute("aria-pressed")).toBe("false"),
      );
    } finally {
      dispose();
    }
  },
);
