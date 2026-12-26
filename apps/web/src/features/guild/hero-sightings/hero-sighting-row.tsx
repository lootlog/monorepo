import type {
  HeroSightingResponseDto,
  TimerResponseDto,
} from "@lootlog/client/main";
import type { TimerCountdownMode } from "@lootlog/domain/timers";
import { ChevronDown, Clock3, MapPin, Users } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@lootlog/ui/components/collapsible";
import {
  LIST_TILE_INSET_CLASS,
  WORKSPACE_LIST_META_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { HERO_SIGHTING_ROW_CLASS } from "./hero-sighting-layout";
import { HeroSightingObservers } from "./hero-sighting-observers";
import { MetaItem } from "@/components/common/meta-item";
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
  const title = t("heroSightings.details", { hero: sighting.hero.name });

  return (
    <article aria-labelledby={titleId}>
      <Collapsible>
        <div className={HERO_SIGHTING_ROW_CLASS}>
          <HeroSightingStatusIcon
            status={status}
            className="size-9 rounded-lg"
          />
          <div className="col-start-2 row-start-1 min-w-0">
            <HeroSightingHero
              id={titleId}
              hero={sighting.hero}
              world={sighting.world}
              showWorld={showWorld}
            />
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
              <MetaItem
                icon={MapPin}
                className="min-w-0 whitespace-normal leading-5"
                label={t("heroSightings.map")}
              >
                <span className="min-w-0 wrap-anywhere">
                  {sighting.mapName}
                </span>
              </MetaItem>
              <HeroSightingStatusLabel
                status={status}
                className={
                  sighting.closedAt === null
                    ? "sr-only"
                    : WORKSPACE_LIST_META_CLASS
                }
              />
              <MetaItem
                icon={Clock3}
                className="leading-5"
                label={
                  sighting.closedAt === null
                    ? t("heroSightings.lastDetected")
                    : t("heroSightings.history.closedAt")
                }
              >
                <RelativeTime
                  at={sighting.closedAt ?? sighting.lastSeenAt}
                  now={now}
                />
              </MetaItem>
              {sighting.manual && (
                <span className={WORKSPACE_LIST_META_CLASS}>
                  {t("heroSightings.manual")}
                </span>
              )}
              {sighting.claims.length > 0 && (
                <MetaItem
                  icon={Users}
                  label={t("heroSightings.claims")}
                  title={t("heroSightings.claims")}
                  className="leading-5"
                >
                  {sighting.claims.length}
                </MetaItem>
              )}
            </div>
          </div>
          <div className="col-start-3 row-start-1 flex items-center justify-end gap-1 xl:col-start-5">
            <HeroSightingHistoryButton
              sighting={sighting}
              onOpen={onOpenHistory}
            />
            <CollapsibleTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="group/details"
                  aria-label={title}
                  title={title}
                />
              }
            >
              <ChevronDown
                aria-hidden
                className="transition-transform group-data-panel-open/details:rotate-180 motion-reduce:transition-none"
              />
            </CollapsibleTrigger>
          </div>
          <div className="col-start-2 col-end-4 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 empty:hidden xl:contents">
            {hasTimer && (
              <HeroSightingTimer
                timer={timer}
                lastTimer={lastTimer}
                countdownMode={countdownMode}
                removeTimerAfterMs={removeTimerAfterMs}
                className="min-w-0 xl:col-start-3 xl:row-start-1"
              />
            )}
            <HeroSightingClaimButton
              sighting={sighting}
              now={now}
              timer={timer}
              className="ml-auto xl:col-start-4 xl:row-start-1"
            />
          </div>
        </div>
        <CollapsibleContent>
          <div className={cn("pb-3", LIST_TILE_INSET_CLASS)}>
            <div className="ml-12 flex min-w-0 flex-wrap items-center gap-x-8 gap-y-2">
              <HeroSightingObservers sighting={sighting} />
              <HeroSightingClaims sighting={sighting} />
              {!hasTimer && (
                <span className={WORKSPACE_LIST_META_CLASS}>
                  {t("heroSightings.noTimer")}
                </span>
              )}
              <HeroSightingWithdrawButton sighting={sighting} />
              {status === "STALE" && (
                <p className={WORKSPACE_LIST_META_CLASS}>
                  {t("heroSightings.staleDescription")}
                </p>
              )}
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </article>
  );
};
