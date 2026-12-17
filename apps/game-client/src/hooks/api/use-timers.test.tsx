import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, onTestFinished } from "vitest";
import { createTimerHttpFixture } from "@/test/timer-http-fixtures";
import { queryKeys } from "@/lib/query-keys";
import { useTimers } from "./use-timers";
import { createGameAccessCache } from "@/lib/game-access-cache";
import { createAccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { createTimerResponseFixture } from "@/test/timer-fixtures";

it("does not refetch fresh timer data on focus or remount", async () => {
  const fixture = createTimerHttpFixture(() => Response.json([]));
  onTestFinished(fixture.cleanup);
  fixture.queryClient.removeQueries({ queryKey: queryKeys.allTimers() });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={fixture.queryClient}>
      {children}
    </QueryClientProvider>
  );

  const first = renderHook(() => useTimers({ world: "luvia" }), { wrapper });
  await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
  expect(fixture.requests).toHaveLength(1);
  act(() => {
    window.dispatchEvent(new Event("focus"));
  });
  expect(fixture.queryClient.isFetching()).toBe(0);
  expect(fixture.requests).toHaveLength(1);
  first.unmount();
  renderHook(() => useTimers({ world: "luvia" }), { wrapper });
  expect(fixture.queryClient.isFetching()).toBe(0);
  expect(fixture.requests).toHaveLength(1);
});

it("completes one initial request while applying the latest policy before exposing its rows", async () => {
  const allowed = createTimerResponseFixture({ guildId: "a" });
  const removed = createTimerResponseFixture({ guildId: "removed" });
  const response = Promise.withResolvers<Response>();
  const fixture = createTimerHttpFixture(() => response.promise);
  fixture.queryClient.removeQueries({ queryKey: queryKeys.allTimers() });
  const access = createGameAccessCache(fixture.queryClient);

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={fixture.queryClient}>
      {children}
    </QueryClientProvider>
  );

  const { result, unmount } = renderHook(() => useTimers({ world: "luvia" }), {
    wrapper,
  });

  try {
    await waitFor(() => expect(fixture.requests).toHaveLength(1));
    act(() =>
      access.apply(
        createAccessPolicySnapshot(
          [
            {
              guild: { id: "a", ownerId: "owner" },
              roles: [
                {
                  permissions: [
                    Capability.LOOTLOG_ACCESS,
                    Capability.LOOTLOG_TIMERS_READ,
                    Capability.LOOTLOG_TIMERS_HEROES_READ,
                  ],
                  lvlRangeFrom: 0,
                  lvlRangeTo: 500,
                },
              ],
            },
          ],
          "reader",
        ),
      ),
    );
    expect(fixture.requests).toHaveLength(1);
    response.resolve(Response.json([allowed, removed]));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((row) => row.guildId)).toEqual(["a"]);
    expect(fixture.requests).toHaveLength(1);
  } finally {
    unmount();
    access.dispose();
    fixture.cleanup();
  }
});
