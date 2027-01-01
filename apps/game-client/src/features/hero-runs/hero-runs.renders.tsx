import { act, render, screen } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import { NpcType } from "@/api/npcs.api";
import { queryKeys } from "@/lib/query-keys";
import { createRealtimeTest } from "@/test/realtime-test";
import { measureRenders } from "@/test/render-scenario";
import { createTimerFixture } from "@/test/timer-fixtures";
import { HeroRunsList } from "./components/hero-runs-list";
import { useHeroRunsStore } from "./hero-runs.store";

it("keeps an event hero countdown current when an unrelated timer arrives", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  const test = createRealtimeTest();
  const now = Date.now();

  const timer = createTimerFixture({
    minSpawnTime: new Date(now + 2_000).toISOString(),
    maxSpawnTime: new Date(now + 60_000).toISOString(),
  });

  const hero = { ...timer, npc: { ...timer.npc, type: NpcType.EVENT_HERO } };

  const elite = {
    ...timer,
    npcId: 20,
    timerKey: "timer-2",
    npc: { ...timer.npc, id: 20, type: NpcType.ELITE2 },
  };

  const key = queryKeys.timers(timer.world);
  test.queryClient.setQueryData(key, [hero]);
  useHeroRunsStore.setState({
    heroes: [{ key: "tanroth", name: timer.npc.name, lvl: timer.npc.lvl }],
  });

  const view = render(
    <HeroRunsList
      guildId={timer.guildId}
      world={timer.world}
      runs={[]}
      canRun={false}
      onPick={() => undefined}
    />,
    { wrapper: test.wrapper },
  );

  onTestFinished(() => {
    view.unmount();
    useHeroRunsStore.setState({ heroes: [] });
    vi.useRealTimers();
  });

  expect(
    await screen.findByTitle("Czas do najwcześniejszego respu"),
  ).toHaveTextContent("00:00:02");
  await measureRenders("hero-runs-unrelated-timer", () => {
    test.queryClient.setQueryData(key, [elite, hero]);
    act(() => vi.advanceTimersByTime(1_000));
  });
  expect(
    screen.getByTitle("Czas do najwcześniejszego respu"),
  ).toHaveTextContent("00:00:01");
  act(() => vi.advanceTimersByTime(1_000));
  expect(screen.getByTitle("Czas do najpóźniejszego respu")).toHaveTextContent(
    "00:00:58",
  );
});
