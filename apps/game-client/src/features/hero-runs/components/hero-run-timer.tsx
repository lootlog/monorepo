import type { FC } from "react";
import { CountdownLabel } from "@/components/common/countdown-label";
import type { Timer } from "@/api/timers.api";
import { getTimerTimeLeft } from "@/features/timers/utils/timers-utils";
import { useNowSelector } from "@/hooks/ui/use-now";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("heroRuns");

export const HeroRunTimer: FC<{ timer: Timer }> = ({ timer }) => {
  const waiting = useNowSelector(
    1_000,
    (epoch) => getTimerTimeLeft(timer, epoch).minTimeLeft > 0,
  );

  return (
    <CountdownLabel
      remainingMs={(epoch) => {
        const { minTimeLeft, maxTimeLeft } = getTimerTimeLeft(timer, epoch);

        return Math.max(0, minTimeLeft > 0 ? minTimeLeft : maxTimeLeft);
      }}
      title={t(waiting ? "timer.waiting" : "timer.open")}
      className={
        waiting
          ? "ll:shrink-0 ll:font-normal ll:tabular-nums ll:text-muted-foreground"
          : "ll:shrink-0 ll:tabular-nums ll:text-emerald-300"
      }
    />
  );
};
