import type { TimerResponseDto } from "@lootlog/client/main";
import {
  getTimerPhase,
  getTimerTimeLeft,
  type TimerCountdownMode,
} from "@lootlog/domain/timers";
import { cn } from "cn";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { RelativeTime } from "@/components/common/relative-time";
import { TimerCountdown } from "@/features/guild/timers/timer-countdown";
import { subscribeToSecondClock } from "@/hooks/utils/second-clock";
import { formatSpawnWindow } from "@/features/guild/timers/format-spawn-window";

type HeroSightingTimerProps = {
  timer: TimerResponseDto | undefined;
  lastTimer: TimerResponseDto | undefined;
  countdownMode: TimerCountdownMode;
  removeTimerAfterMs: number;
  className?: string;
};

export const HeroSightingTimer = ({
  timer,
  lastTimer,
  countdownMode,
  removeTimerAfterMs,
  className,
}: HeroSightingTimerProps) => {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- second clock subscription that ticks the sighting age
  useEffect(() => subscribeToSecondClock(() => setNow(Date.now())), []);

  const liveTimer = timer ?? (lastTimer?.deletedAt ? undefined : lastTimer);
  const liveTimeLeft = liveTimer && getTimerTimeLeft(liveTimer, now);

  const livePhase =
    liveTimeLeft && getTimerPhase(liveTimeLeft, removeTimerAfterMs);

  if (liveTimer && liveTimeLeft && livePhase && livePhase !== "expired") {
    return (
      <span className={cn("flex flex-col gap-0.5", className)}>
        <span className="sr-only">{t("heroSightings.respawn")}</span>
        <TimerCountdown
          timeLeft={liveTimeLeft}
          phase={livePhase}
          countdownMode={countdownMode}
        />
        <span className="text-xs text-muted-foreground tabular-nums">
          {t("heroSightings.spawnWindow", {
            window: formatSpawnWindow(
              liveTimer.minSpawnTime,
              liveTimer.maxSpawnTime,
              now,
            ),
          })}
        </span>
      </span>
    );
  }

  const ended = timer ?? lastTimer;

  if (!ended) {
    return (
      <span className={cn("text-xs text-muted-foreground", className)}>
        {t("heroSightings.noTimer")}
      </span>
    );
  }

  const deletedAt = ended.deletedAt ?? null;

  return (
    <span
      className={cn("flex flex-col gap-0.5", className)}
      title={t("heroSightings.lostTrackingDescription")}
    >
      <span className="flex flex-wrap items-baseline gap-x-1 text-sm leading-5 font-medium text-muted-foreground">
        {t(
          deletedAt === null
            ? "heroSightings.timerEnded"
            : "heroSightings.timerDeleted",
        )}
        <RelativeTime
          at={deletedAt ?? ended.maxSpawnTime}
          now={now}
          className="text-sm"
        />
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {t("heroSightings.lastSpawnWindow", {
          window: formatSpawnWindow(
            ended.minSpawnTime,
            ended.maxSpawnTime,
            now,
          ),
        })}
      </span>
      <span className="sr-only">
        {t("heroSightings.lostTrackingDescription")}
      </span>
    </span>
  );
};
