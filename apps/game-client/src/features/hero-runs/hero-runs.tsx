import { useWindowOpen } from "@/hooks/ui/use-window-open";
import { useWindowPresence } from "@/hooks/ui/use-window-presence";
import { useLoadedTimers } from "@/hooks/api/use-timers";
import { useHeroRuns } from "@/hooks/api/use-hero-runs";
import { useGameStore } from "@/store/game.store";
import { HeroRunsWindow } from "./hero-runs-window";
import { useHeroRunsStore } from "./hero-runs.store";
import { useHeroRunTracker } from "./hooks/use-hero-run-tracker";
import { useAutomaticHeroSearch } from "./hooks/use-automatic-hero-search";
import { usePassiveHeroSpots } from "./hooks/use-passive-hero-spots";
import { useHeroRunsSocket } from "./hooks/use-hero-runs-socket";

const EMPTY_TIMERS = [] as const;

export const HeroRuns = () => {
  useHeroRunsSocket();

  const world = useGameStore((state) => state.game?.world);
  const open = useWindowOpen("hero-runs");
  const hasPicks = useHeroRunsStore((state) => state.heroes.length > 0);
  const { shouldRender } = useWindowPresence(open);
  const { query, runs } = useHeroRuns(world, open || hasPicks);

  const timers = useLoadedTimers(world ?? "") ?? EMPTY_TIMERS;
  const active = useHeroRunTracker(runs, timers);
  const nearby = usePassiveHeroSpots();
  useAutomaticHeroSearch(nearby, runs, timers, active, query.isSuccess);

  return shouldRender && world ? (
    <HeroRunsWindow isOpen={open} world={world} query={query} runs={runs} />
  ) : null;
};
