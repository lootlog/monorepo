import { act, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { expect, it, onTestFinished, vi } from "vitest";
import { patchTimerList } from "@lootlog/client/timers";
import { NpcType } from "@/api/npcs.api";
import { SocketProvider } from "@/contexts/socket-context";
import { queryKeys } from "@/lib/query-keys";
import { createTimerFixture } from "@/test/timer-fixtures";
import { createTimerRealtimeFixture } from "@/test/timer-realtime-fixtures";
import { measureRenders } from "@/test/render-scenario";
import { createTimerViewFixture } from "./timer-view-fixtures";
import { TimersView } from "./timers-view";

const FULL_WORLD = 121;

const HOUR_MS = 3_600_000;

const waitingTimer = (index: number, now: number) => {
  const name = `Heros ${index}`;

  const timer = createTimerFixture({
    world: "gefion",
    timerKey: name,
    npcId: 1_000 + index,
    minSpawnTime: new Date(now + HOUR_MS + index * 60_000).toISOString(),
    maxSpawnTime: new Date(now + 2 * HOUR_MS + index * 60_000).toISOString(),
  });

  const type = index === 0 ? NpcType.ELITE2 : NpcType.HERO;

  return { ...timer, npc: { ...timer.npc, id: 1_000 + index, name, type } };
};

const mountFullWorld = async () => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  const now = Date.now();

  const timers = Array.from({ length: FULL_WORLD }, (_, index) =>
    waitingTimer(index, now),
  );

  const fixture = createTimerViewFixture(timers);
  const gateway = createTimerRealtimeFixture();

  const view = render(
    <QueryClientProvider client={fixture.queryClient}>
      <SocketProvider accessPolicyObservers={[]}>
        <TimersView isOpen isUnderBag />
      </SocketProvider>
    </QueryClientProvider>,
  );

  onTestFinished(() => {
    view.unmount();
    gateway.cleanup();
    fixture.cleanup();
    vi.useRealTimers();
  });

  await screen.findByText(/Heros 120/);

  return { now, queryClient: fixture.queryClient };
};

it("timers under the bag count down one second on a full world", async () => {
  await mountFullWorld();
  expect(screen.getByText("02:00:00")).toBeVisible();
  await measureRenders("timers-clock-tick", () => {
    act(() => vi.advanceTimersByTime(1_000));
  });
  expect(screen.getByText("01:59:59")).toBeVisible();
  expect(screen.getAllByText(/Heros \d+/)).toHaveLength(FULL_WORLD);
});

it("updates one timer in a full grid with map presence", async () => {
  const { now, queryClient } = await mountFullWorld();
  const reset = { ...waitingTimer(1, now + 3 * HOUR_MS), wasReset: true };

  await measureRenders("timers-update", async () => {
    patchTimerList(queryClient, queryKeys.timers("gefion"), {
      kind: "upsert",
      timer: reset,
    });
    await screen.findByText(/\[R\] \[H\] Heros 1\b/);
  });

  expect(screen.getAllByText(/Heros \d+/).at(-1)).toHaveTextContent(
    /Heros 1\b/,
  );
  expect(screen.getByText("05:01:00")).toBeVisible();
  act(() => vi.advanceTimersByTime(1_000));
  expect(screen.getByText("05:00:59")).toBeVisible();
});
