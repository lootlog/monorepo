import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { NpcSearchTile } from "@/components/tiles/npc-search-tile";
import { cn } from "cn";
import { upperFirst } from "es-toolkit";
import { Globe, User } from "lucide-react";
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
import { LIST_TILE_HOVER_CLASS } from "@lootlog/ui/lib/list-tile";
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

  const npcName = timer.npc?.name ?? "";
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
        <PopoverContent className="grid w-auto gap-2 px-3 py-2">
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
        {npcIcon && <NpcSearchTile icon={npcIcon} />}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
            <span className="min-w-0 wrap-anywhere text-sm font-semibold leading-tight">
              {npcName}
            </span>
            {npcLevel && (
              <span className="shrink-0 text-xs text-muted-foreground">
                {npcLevel}
              </span>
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
                  nameClassName="text-xs leading-tight font-normal"
                />
              </MetaItem>
            )}
          </span>
        </span>
        <span className="hidden shrink-0 flex-col gap-0.5 text-right text-xs tabular-nums @[45rem]:flex">
          <span className="text-muted-foreground">
            {t("timers.details.window")}
          </span>
          <span className="font-medium">{spawnWindow}</span>
        </span>
        <span
          data-slot="timer-clock"
          className="flex shrink-0 flex-col items-end gap-0.5 tabular-nums @md:min-w-24"
        >
          <TimerCountdown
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
