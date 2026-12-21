import { useState } from "react";
import { useTimersStore } from "@/store/timers.store";
import type { Timer } from "@/api/timers.api";
import {
  getTimerPhase,
  type TimerCountdownMode,
  type TimerPhase,
} from "@lootlog/domain/timers";
import { useNowSelector } from "@/hooks/ui/use-now";
import { getTimerTimeLeft } from "../utils/timers-utils";
import { TimerCountdownLabel } from "./timer-countdown-label";
import { TimerTileView, type TimerTileViewProps } from "./timer-tile-view";

const FLASHING_PHASES: ReadonlySet<TimerPhase> = new Set([
  "entrance",
  "window",
]);

type TimerLiveTileProps = Omit<
  TimerTileViewProps,
  "phase" | "phaseFlashCount" | "timeLabel"
> & {
  countdownMode: TimerCountdownMode;
  timer: Timer;
};

export const TimerLiveTile = ({
  countdownMode,
  timer,
  ...tileProps
}: TimerLiveTileProps) => {
  const removeTimerAfterMs = useTimersStore(
    (state) => state.generalConfig.removeTimerAfterMs,
  );

  const phase = useNowSelector(1_000, (epoch) =>
    getTimerPhase(getTimerTimeLeft(timer, epoch), removeTimerAfterMs),
  );

  const [phaseFlash, setPhaseFlash] = useState({ phase, count: 0 });

  if (phaseFlash.phase !== phase) {
    setPhaseFlash({
      phase,
      count: phaseFlash.count + (FLASHING_PHASES.has(phase) ? 1 : 0),
    });
  }

  return (
    <TimerTileView
      {...tileProps}
      phase={phase}
      phaseFlashCount={phaseFlash.count}
      timeLabel=<TimerCountdownLabel
        countdownMode={countdownMode}
        timer={timer}
      />
    />
  );
};
