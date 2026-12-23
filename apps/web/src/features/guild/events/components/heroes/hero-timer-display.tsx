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
import { getHeroTimerCountdownState } from "./hero-timer-countdown-state";
import type { TFunction } from "i18next";
import { formatDuration } from "@/utils/date/format-duration";

interface HeroTimerDisplayProps {
  timer: EventTimer | undefined;
  t: TFunction;
}

const PHASE_PRESENTATION = {
  waiting: {
    Icon: Hourglass,
    className: "text-signal-timer",
    labelKey: "events.heroes.untilMin",
  },
  open: {
    Icon: Clock,
    className: "text-signal-ready",
    labelKey: "events.heroes.untilMax",
  },
  expired: {
    Icon: AlarmClock,
    className: "text-signal-alert",
    labelKey: "events.heroes.afterMax",
  },
} as const;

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
    <HeroTimerDisplayContent
      key={timer.minSpawnTime + timer.maxSpawnTime}
      timer={timer}
      t={t}
    />
  );
};

const HeroTimerDisplayContent = ({
  timer,
  t,
}: {
  timer: EventTimer;
  t: TFunction;
}) => {
  const [{ phase, timeLeftMilliseconds }, setCountdown] = useState(() =>
    getHeroTimerCountdownState(timer, Date.now()),
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- second clock subscription that ticks the time left
  useEffect(
    () =>
      subscribeToSecondClock(() =>
        setCountdown(getHeroTimerCountdownState(timer, Date.now())),
      ),
    [timer],
  );

  const { Icon, className, labelKey } = PHASE_PRESENTATION[phase];

  const displayTime =
    phase === "expired"
      ? formatDuration(
          Math.floor(Math.abs(timeLeftMilliseconds) / 1000),
          "clock",
        )
      : parseMsToTime(timeLeftMilliseconds);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            className={cn(
              "inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap tabular-nums",
              className,
            )}
          >
            <Icon aria-hidden className="size-3" />
            {t(labelKey, { time: displayTime })}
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
