import { render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { expect, it, onTestFinished, vi } from "vitest";
import { createTimerFixture } from "@/test/timer-fixtures";
import { commitsSoFar } from "@/test/render-counter";
import { measureRenders, waitForQuietTree } from "@/test/render-scenario";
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

  return { ...timer, npc: { ...timer.npc, id: 1_000 + index, name } };
};

it("timers under the bag count down one second on a full world", async () => {
  const now = Date.now();

  const fixture = createTimerViewFixture(
    Array.from({ length: FULL_WORLD }, (_, index) => waitingTimer(index, now)),
  );

  const view = render(
    <QueryClientProvider client={fixture.queryClient}>
      <TimersView isOpen isUnderBag />
    </QueryClientProvider>,
  );

  onTestFinished(() => {
    view.unmount();
    fixture.cleanup();
  });

  await screen.findByText(/Heros 120/);
  await waitForQuietTree();

  await measureRenders("timers-clock-tick", async () => {
    const before = commitsSoFar();

    await vi.waitFor(() => expect(commitsSoFar()).toBeGreaterThan(before), {
      interval: 20,
      timeout: 3_000,
    });
  });

  expect(screen.getAllByText(/Heros \d+/)).toHaveLength(FULL_WORLD);
});
