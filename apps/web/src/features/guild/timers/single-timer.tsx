import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { NpcSearchTile } from "@/components/tiles/npc-search-tile";
import { cn } from "cn";
import { upperFirst } from "es-toolkit";
import { Clock3, Globe, Hourglass, User } from "lucide-react";
import { useEffect, useId, useState, type FC, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type {
  HeroSightingResponseDto,
  TimerResponseDto,
} from "@lootlog/client/main";
import type { TimerColorPaint } from "@lootlog/domain/timer-colors";
import {
  getTimerPhase,
  getTimerTimeLeft,
  type TimerCountdownMode,
} from "@lootlog/domain/timers";
import { formatLevel } from "@lootlog/domain/profession";
import { TimerPhaseArrival } from "./timer-phase-arrival";
import { subscribeToSecondClock } from "@/hooks/utils/second-clock";
import { MemberIdentity } from "@/components/common/member-identity";
import { MetaItem } from "@/components/common/meta-item";
import {
  LIST_TILE_HOVER_CLASS,
  WORKSPACE_LIST_TITLE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { TIMER_ROW_CLASS } from "./timers-layout";
import { TimerCountdown } from "./timer-countdown";
import { TimerDetails } from "./timer-details";
import { HeroSightingTimerLocation } from "@/features/guild/hero-sightings/hero-sighting-timer-location";

const veil = (color: string, isExpired: boolean) =>
  isExpired ? `color-mix(in srgb, ${color}, black 40%)` : color;

type SingleTimerProps = {
  timer: TimerResponseDto;
  spawnWindow: string;
  paint: TimerColorPaint;
  countdownMode: TimerCountdownMode;
  removeTimerAfterMs: number;
  showWorld?: boolean;
  heroSighting?: HeroSightingResponseDto;
  actions?: ReactNode;
};

export const SingleTimer: FC<SingleTimerProps> = ({
  timer,
  spawnWindow,
  paint,
  countdownMode,
  removeTimerAfterMs,
  showWorld = false,
  heroSighting,
  actions,
}) => {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now);
  const contentId = useId();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- second clock subscription that ticks the timer
  useEffect(() => subscribeToSecondClock(() => setNow(Date.now())), []);

  const timeLeft = getTimerTimeLeft(timer, now);
  const phase = getTimerPhase(timeLeft, removeTimerAfterMs);
  const schedule = `${timer.minSpawnTime}/${timer.maxSpawnTime}/${timer.entranceClosesAt ?? ""}`;

  const fill = veil(paint.fill, phase === "expired");

  const npcName = timer.npc?.name ?? timer.timerKey;
  const npcIcon = timer.npc?.icon ?? null;

  const npcLevel =
    timer.npc && timer.npc.lvl > 0
      ? formatLevel(timer.npc.lvl, timer.npc.prof)
      : null;

  return (
    <div
      data-timer-phase={phase}
      style={{
        backgroundColor: `color-mix(in srgb, ${fill} 25%, transparent)`,
      }}
      className="relative h-full w-full"
    >
      <TimerPhaseArrival key={schedule} phase={phase} />
      <Popover>
        <PopoverTrigger
          openOnHover
          render={
            <button
              type="button"
              aria-labelledby={contentId}
              className={cn(
                "absolute inset-0 cursor-pointer focus-ring-inset focus-visible:z-10 data-popup-open:bg-primary/5",
                LIST_TILE_HOVER_CLASS,
              )}
            />
          }
        />
        <PopoverContent className="grid w-auto max-w-[min(21rem,calc(100vw-2rem))] gap-2 px-3 py-2">
          <TimerDetails timer={timer} phase={phase} />
        </PopoverContent>
      </Popover>
      <div
        id={contentId}
        className={cn(
          "pointer-events-none relative h-full text-left",
          TIMER_ROW_CLASS,
        )}
      >
        {npcIcon ? (
          <NpcSearchTile icon={npcIcon} />
        ) : (
          <span className="grid h-10 w-8 shrink-0 place-items-center text-muted-foreground">
            <Hourglass aria-hidden="true" className="size-4" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={cn(WORKSPACE_LIST_TITLE_CLASS, "text-balance")}>
            <span>{npcName}</span>
            {npcLevel && (
              <>
                {" "}
                <span className="text-xs font-normal whitespace-nowrap text-muted-foreground">
                  {npcLevel}
                </span>
              </>
            )}
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 empty:hidden">
            {showWorld && (
              <MetaItem
                icon={Globe}
                label={t("loots.list.worldLabel")}
                className="shrink-0"
              >
                {upperFirst(timer.world)}
              </MetaItem>
            )}
            {heroSighting && (
              <HeroSightingTimerLocation
                timer={timer}
                sighting={heroSighting}
                now={now}
              />
            )}
            {timer.member?.name && (
              <MetaItem icon={User} className="min-w-0">
                <MemberIdentity
                  member={{ memberId: timer.member.id }}
                  fallback={{ name: timer.member.name }}
                  display="name"
                  className="pointer-events-auto"
                  nameClassName="text-xs leading-tight font-normal whitespace-normal wrap-anywhere"
                />
              </MetaItem>
            )}
          </span>
        </span>
        <span className="hidden shrink-0 items-center gap-1.5 text-xs text-muted-foreground tabular-nums @[45rem]:flex">
          <Clock3 aria-hidden="true" className="size-3.5" />
          <span className="sr-only">{t("timers.details.window")}</span>
          {spawnWindow}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5 tabular-nums @md:min-w-24">
          <TimerCountdown
            className="text-[0.9375rem] leading-5"
            key={schedule}
            timeLeft={timeLeft}
            phase={phase}
            countdownMode={countdownMode}
          />
          <span className="max-w-24 text-right text-xs leading-tight text-muted-foreground">
            {t(`timers.phase.${phase}`)}
          </span>
        </span>
        {actions}
      </div>
    </div>
  );
};
