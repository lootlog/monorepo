import { createEventListItem } from "@/test/event-fixtures";
import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getListEventsQueryKey } from "@lootlog/client/main";
import { createRealtimeTest } from "@/test/realtime-test";
import { useEventSignup } from "./use-event-signup";

afterEach(() => {
  vi.useRealTimers();
});

it("unlocks signups in the second they open, between two refreshes of the event window", () => {
  const { queryClient, wrapper } = createRealtimeTest();
  vi.useFakeTimers({ now: new Date("2026-03-21T12:00:00Z") });
  const openedAt = Date.now();

  const targetRef = {
    guildId: "guild-1",
    eventId: "event",
    heroId: "ice",
    world: "luvia",
  };

  queryClient.setQueryData(
    getListEventsQueryKey(targetRef, { world: targetRef.world }),
    [
      createEventListItem({
        id: targetRef.eventId,
        assignmentTimeoutMinutes: 5,
        signupOpensAt: new Date(openedAt + 3_000).toISOString(),
      }),
    ],
  );

  const { result } = renderHook(
    () => useEventSignup(targetRef, {}, undefined, openedAt),
    { wrapper },
  );

  expect(result.current.signupNotice).toContain("Zapisy od");
  act(() => vi.advanceTimersByTime(3_000));
  expect(result.current.signupNotice).toBeUndefined();
});
