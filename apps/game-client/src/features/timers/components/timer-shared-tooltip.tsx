import type { FC } from "react";
import { useDelayedVisibility } from "@/hooks/ui/use-delayed-visibility";
import { TIMER_TOOLTIP_EXPAND_DELAY_MS } from "../constants/timer-tooltip";
import { useTimerNpcPresence } from "../hooks/use-timer-npc-presence";
import type { TimerWithTimeLeft } from "../utils/timers-utils";
import { useTimerMapStatus } from "./timer-map-presence-provider";
import { TimerTooltip } from "./timer-tooltip";

type TimerSharedTooltipProps = {
  guildNamesById: Record<string, string>;
  timer: TimerWithTimeLeft;
};

export const TimerSharedTooltip: FC<TimerSharedTooltipProps> = ({
  guildNamesById,
  timer,
}) => {
  const mapStatus = useTimerMapStatus(timer);
  const standing = useTimerNpcPresence(timer);
  const expanded = useDelayedVisibility(true, TIMER_TOOLTIP_EXPAND_DELAY_MS);

  return (
    <TimerTooltip
      timer={timer}
      guildNamesById={guildNamesById}
      {...mapStatus}
      standing={standing}
      expanded={expanded}
    />
  );
};
