import { useWindowOpen } from "@/hooks/ui/use-window-open";
import { useWindowRetention } from "@/hooks/ui/use-window-presence";
import { useLoadedHeroTimers } from "@/hooks/api/use-timers";
import { useHeroRuns } from "@/hooks/api/use-hero-runs";
import { useGameStore } from "@/store/game.store";
import { HeroRunsWindow } from "./hero-runs-window";
import { useHeroRunsStore } from "./hero-runs.store";
import { useHeroRunTracker } from "./hooks/use-hero-run-tracker";
import { HeroSpotObserver } from "./hero-spot-observer";
import { useHeroRunsSocket } from "./hooks/use-hero-runs-socket";

const EMPTY_TIMERS = [] as const;

export const HeroRuns = () => {
  useHeroRunsSocket();

  const world = useGameStore((state) => state.game?.world);
  const open = useWindowOpen("hero-runs");
  const hasPicks = useHeroRunsStore((state) => state.heroes.length > 0);
  const { shouldRender } = useWindowRetention(open);
  const { query, runs } = useHeroRuns(world, open || hasPicks);

  const timers =
    useLoadedHeroTimers(world ?? "", hasPicks || runs.length > 0) ??
    EMPTY_TIMERS;

  const active = useHeroRunTracker(runs, timers);

  return (
    <>
      <HeroSpotObserver
        runs={runs}
        timers={timers}
        active={active}
        loaded={query.isSuccess}
      />
      {shouldRender && world ? (
        <HeroRunsWindow isOpen={open} world={world} query={query} runs={runs} />
      ) : null}
    </>
  );
};
