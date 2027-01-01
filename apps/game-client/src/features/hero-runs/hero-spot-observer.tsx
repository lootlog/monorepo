import type { HeroRunResponseDto } from "@lootlog/client/main";
import type { Timer } from "@/api/timers.api";
import { useAutomaticHeroSearch } from "./hooks/use-automatic-hero-search";
import { usePassiveHeroSpots } from "./hooks/use-passive-hero-spots";

type HeroSpotObserverProps = {
  runs: readonly HeroRunResponseDto[];
  timers: readonly Timer[];
  active: boolean;
  loaded: boolean;
};

export const HeroSpotObserver = ({
  runs,
  timers,
  active,
  loaded,
}: HeroSpotObserverProps) => {
  const nearby = usePassiveHeroSpots();
  useAutomaticHeroSearch(nearby, runs, timers, active, loaded);

  return null;
};
