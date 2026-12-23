import type { FC } from "react";
import { parseMsToTime } from "@lootlog/datetime";
import type { Timer } from "@/api/timers.api";
import { getTimerTimeLeft } from "@/features/timers/utils/timers-utils";
import { useNow } from "@/hooks/ui/use-now";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("heroRuns");

export const HeroRunTimer: FC<{ timer: Timer }> = ({ timer }) => {
  const now = useNow(1_000);
  const { minTimeLeft, maxTimeLeft } = getTimerTimeLeft(timer, now);
  const waiting = minTimeLeft > 0;
  const time = parseMsToTime(Math.max(0, waiting ? minTimeLeft : maxTimeLeft));

  return (
    <span
      title={t(waiting ? "timer.waiting" : "timer.open")}
      className={
        waiting
          ? "ll:shrink-0 ll:font-normal ll:tabular-nums ll:text-muted-foreground"
          : "ll:shrink-0 ll:tabular-nums ll:text-emerald-300"
      }
    >
      {time}
    </span>
  );
};
