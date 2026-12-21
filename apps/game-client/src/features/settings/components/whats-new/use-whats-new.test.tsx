import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { useWhatsNew } from "./use-whats-new";

const renderWhatsNew = (feed: object[], options = { fetchNow: true }) => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json(feed),
  );

  const queryClient = new QueryClient();

  return renderHook(() => useWhatsNew(options), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
};

const entry = {
  id: "2026-12-01-known",
  date: "2026-12-01",
  type: "feature",
  surfaces: ["game-client"],
  title: "Known",
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

it("keeps readable entries from a feed published by a newer web build", async () => {
  const { result } = renderWhatsNew([
    { ...entry, surfaces: ["game-client", "future-surface"], extra: true },
    { ...entry, id: "2026-12-02-unknown-type", type: "future-type" },
  ]);

  await waitFor(() => expect(result.current.weeks).toHaveLength(1));

  expect(result.current.weeks[0]?.entries).toEqual([
    { ...entry, surfaces: ["game-client"] },
  ]);
});

it("treats the first loaded feed as already read instead of announcing every past entry", async () => {
  const { result } = renderWhatsNew([entry]);

  await waitFor(() => expect(result.current.weeks).toHaveLength(1));

  expect(result.current.unreadIds).toEqual([]);
  expect(localStorage.length).toBe(1);
});

it("leaves the feed request out of startup unless the list is on screen", async () => {
  vi.useFakeTimers();
  renderWhatsNew([entry], { fetchNow: false });

  await act(() => vi.advanceTimersByTimeAsync(4000));

  expect(fetch).not.toHaveBeenCalled();

  await act(() => vi.advanceTimersByTimeAsync(2000));

  expect(fetch).toHaveBeenCalledTimes(1);
});
