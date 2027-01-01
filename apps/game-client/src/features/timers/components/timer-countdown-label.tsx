import { parseMsToTime } from "@lootlog/datetime";
import {
  getTimerCountdownMs,
  type TimerCountdownMode,
} from "@lootlog/domain/timers";
import type { Timer } from "@/api/timers.api";
import { subscribeClock } from "@/hooks/ui/use-now";
import { getTimerTimeLeft } from "../utils/timers-utils";

type TimerCountdownLabelProps = {
  countdownMode: TimerCountdownMode;
  timer: Timer;
};

export const TimerCountdownLabel = ({
  countdownMode,
  timer,
}: TimerCountdownLabelProps) => (
  <span
    ref={(element) => {
      if (!element) return;
      const text = document.createTextNode("");
      element.replaceChildren(text);

      return subscribeClock(1_000, (epoch) => {
        const label = parseMsToTime(
          getTimerCountdownMs(getTimerTimeLeft(timer, epoch), countdownMode),
        );

        if (text.data !== label) text.data = label;
      });
    }}
  />
);
