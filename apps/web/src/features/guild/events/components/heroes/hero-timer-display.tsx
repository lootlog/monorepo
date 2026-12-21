import { subscribeToSecondClock } from "@/hooks/utils/second-clock";
import { useState, useEffect } from "react";
import { AlarmClock, Clock, Hourglass } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { parseMsToTime } from "@lootlog/datetime";
import { cn } from "cn";
import type { EventTimer } from "@/lib/api/event-types";
import { formatTime } from "../../utils/format-date";
import type { TFunction } from "i18next";
import { formatDuration } from "@/utils/date/format-duration";

interface HeroTimerDisplayProps {
  timer: EventTimer | undefined;
  t: TFunction;
}

const getHeroTimerTimeLeft = (timer: EventTimer) =>
  new Date(timer.maxSpawnTime).getTime() - Date.now();

export const HeroTimerDisplay = ({ timer, t }: HeroTimerDisplayProps) => {
  if (!timer) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
        <Clock className="w-3 h-3" />
        {t("events.heroes.noTimer")}
      </span>
    );
  }

  return (
    <HeroTimerDisplayContent key={timer.maxSpawnTime} timer={timer} t={t} />
  );
};

const HeroTimerDisplayContent = ({
  timer,
  t,
}: {
  timer: EventTimer;
  t: TFunction;
}) => {
  const windowDuration =
    Date.parse(timer.maxSpawnTime) - Date.parse(timer.minSpawnTime);

  const [timeLeft, setTimeLeft] = useState(() => getHeroTimerTimeLeft(timer));

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- second clock subscription that ticks the time left
  useEffect(() => {
    const maxSpawnTime = new Date(timer.maxSpawnTime).getTime();

    return subscribeToSecondClock(() => {
      setTimeLeft(maxSpawnTime - Date.now());
    });
  }, [timer.maxSpawnTime]);

  const isOverdue = timeLeft <= 0;
  const waiting = timeLeft > windowDuration;
  const TimerIcon = isOverdue ? AlarmClock : waiting ? Hourglass : Clock;

  const displayTime = isOverdue
    ? `-${formatDuration(Math.floor(Math.abs(timeLeft) / 1000), "clock")}`
    : parseMsToTime(timeLeft);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            className={cn(
              "inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap tabular-nums",
              isOverdue
                ? "text-signal-alert"
                : waiting
                  ? "text-signal-timer"
                  : "text-signal-ready",
            )}
          >
            <TimerIcon className="size-3" />
            {displayTime}
          </span>
        }
      />
      <TooltipContent>
        <p className="text-sm">
          {t("events.respawn.minSpawnTime")}:{" "}
          {formatTime(new Date(timer.minSpawnTime))}
        </p>
        <p className="text-sm">
          {t("events.respawn.maxSpawnTime")}:{" "}
          {formatTime(new Date(timer.maxSpawnTime))}
        </p>
      </TooltipContent>
    </Tooltip>
  );
};
