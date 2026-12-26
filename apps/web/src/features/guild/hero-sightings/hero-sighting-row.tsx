import type {
  HeroSightingResponseDto,
  TimerResponseDto,
} from "@lootlog/client/main";
import type { TimerCountdownMode } from "@lootlog/domain/timers";
import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { HERO_SIGHTING_ROW_CLASS } from "./hero-sighting-layout";
import { HeroSightingObservers } from "./hero-sighting-observers";
import { RelativeTime } from "@/components/common/relative-time";
import { HeroSightingClaimButton } from "./hero-sighting-claim-button";
import { HeroSightingClaims } from "./hero-sighting-claims";
import { HeroSightingHero } from "./hero-sighting-hero";
import { HeroSightingHistoryButton } from "./hero-sighting-history-button";
import { getHeroSightingStatus } from "./hero-sighting-status";
import { HeroSightingStatusIcon } from "./hero-sighting-status-icon";
import { HeroSightingStatusLabel } from "./hero-sighting-status-label";
import { HeroSightingTimer } from "./hero-sighting-timer";
import { HeroSightingWithdrawButton } from "./hero-sighting-withdraw-button";

type HeroSightingRowProps = {
  sighting: HeroSightingResponseDto;
  timer: TimerResponseDto | undefined;
  lastTimer: TimerResponseDto | undefined;
  now: number;
  showWorld: boolean;
  countdownMode: TimerCountdownMode;
  removeTimerAfterMs: number;
  onOpenHistory: (sighting: HeroSightingResponseDto) => void;
};

export const HeroSightingRow = ({
  sighting,
  timer,
  lastTimer,
  now,
  showWorld,
  countdownMode,
  removeTimerAfterMs,
  onOpenHistory,
}: HeroSightingRowProps) => {
  const { t } = useTranslation();
  const status = getHeroSightingStatus(sighting, now, timer);
  const titleId = `hero-sighting-${sighting.id}`;

  const hasTimer = Boolean(timer ?? lastTimer);

  return (
    <article aria-labelledby={titleId} className={HERO_SIGHTING_ROW_CLASS}>
      <HeroSightingStatusIcon
        status={status}
        className="size-9 rounded-lg xl:row-start-1"
      />

      <div className="col-start-2 row-start-1 flex min-w-0 flex-col gap-0.5 self-center xl:col-span-1">
        <HeroSightingHero
          id={titleId}
          hero={sighting.hero}
          world={sighting.world}
          showWorld={showWorld}
        />
        <p className="flex min-w-0 items-start gap-1.5 text-sm leading-5 font-medium">
          <MapPin
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <span className="sr-only">{`${t("heroSightings.map")}: `}</span>
          <span className="min-w-0 wrap-anywhere">{sighting.mapName}</span>
        </p>
        <span className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
          <HeroSightingStatusLabel
            status={status}
            className={
              status === "ROAMING" || status === "SPAWNING"
                ? "sr-only"
                : undefined
            }
          />
          {sighting.closedAt === null && (
            <span className="sr-only">{t("heroSightings.lastDetected")}</span>
          )}
          <RelativeTime
            at={sighting.closedAt ?? sighting.lastSeenAt}
            now={now}
          />
          {!hasTimer && (
            <span className="xl:hidden">· {t("heroSightings.noTimer")}</span>
          )}
        </span>
      </div>
      <HeroSightingObservers
        sighting={sighting}
        className="col-start-2 col-end-4 row-start-2 mt-1 xl:mt-0 xl:col-start-3 xl:row-start-1"
      />
      {hasTimer ? (
        <HeroSightingTimer
          timer={timer}
          lastTimer={lastTimer}
          countdownMode={countdownMode}
          removeTimerAfterMs={removeTimerAfterMs}
          className="col-start-2 col-end-4 row-start-3 mt-1 min-w-0 xl:col-start-4 xl:col-end-5 xl:row-start-1 xl:mt-0"
        />
      ) : (
        <span className="hidden text-xs text-muted-foreground xl:col-start-4 xl:row-start-1 xl:block">
          {t("heroSightings.noTimer")}
        </span>
      )}

      <div className="col-start-2 col-end-4 row-start-4 mt-2 flex min-w-0 flex-wrap items-center justify-between gap-2 empty:hidden xl:col-start-5 xl:col-end-6 xl:row-start-1 xl:mt-0">
        <HeroSightingClaims sighting={sighting} />
        <HeroSightingClaimButton sighting={sighting} now={now} timer={timer} />
      </div>
      <div className="col-start-3 row-start-1 flex flex-col gap-1 xl:col-start-6 xl:flex-row">
        <HeroSightingHistoryButton sighting={sighting} onOpen={onOpenHistory} />
        <HeroSightingWithdrawButton sighting={sighting} />
      </div>
    </article>
  );
};
