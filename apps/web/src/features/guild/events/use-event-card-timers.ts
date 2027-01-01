import { useSecondClockValue } from "@/hooks/utils/use-second-clock-value";
import type { EventListItemResponseDto } from "@lootlog/client/main";
import {
  getHeroTimerCountdownState,
  type HeroTimerCountdownState,
} from "./components/heroes/hero-timer-countdown-state";

export function useEventCardTimers(
  targetTimers: EventListItemResponseDto["targetTimers"],
) {
  const second = useSecondClockValue(
    () => Math.floor(Date.now() / 1000),
    Boolean(targetTimers?.length),
  );

  if (!targetTimers) return {};

  const timers = new Map<string, HeroTimerCountdownState>();
  let spawning = 0;
  let gaps = 0;

  for (const target of targetTimers) {
    const state = getHeroTimerCountdownState(target, second * 1000);
    timers.set(target.heroId, state);

    if (state.phase === "open") {
      spawning++;
      gaps += target.gapCount;
    }
  }

  return { timers, spawning, gaps };
}
