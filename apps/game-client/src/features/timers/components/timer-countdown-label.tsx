import { parseMsToTime } from "@lootlog/datetime";
import {
  getTimerCountdownMs,
  type TimerCountdownMode,
} from "@lootlog/domain/timers";
import type { Timer } from "@/api/timers.api";
import { useNowSelector } from "@/hooks/ui/use-now";
import { getTimerTimeLeft } from "../utils/timers-utils";

type TimerCountdownLabelProps = {
  countdownMode: TimerCountdownMode;
  timer: Timer;
};

export const TimerCountdownLabel = ({
  countdownMode,
  timer,
}: TimerCountdownLabelProps) =>
  useNowSelector(1_000, (epoch) =>
    parseMsToTime(
      getTimerCountdownMs(getTimerTimeLeft(timer, epoch), countdownMode),
    ),
  );
