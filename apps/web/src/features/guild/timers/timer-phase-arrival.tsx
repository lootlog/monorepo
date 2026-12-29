import type { TimerPhase } from "@lootlog/domain/timers";
import { useChangeCount } from "@lootlog/ui/hooks/use-change-count";
import { cn } from "cn";
import { TIMER_PHASE_TEXT_CLASS } from "./timer-phase-text-class";

export function TimerPhaseArrival({ phase }: { phase: TimerPhase }) {
  const change = useChangeCount(phase);

  if (change === 0 || (phase !== "window" && phase !== "entrance")) return null;

  return (
    <span
      key={change}
      data-slot="timer-phase-arrival"
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 animate-arrival motion-reduce:animate-none",
        TIMER_PHASE_TEXT_CLASS[phase],
      )}
    />
  );
}
