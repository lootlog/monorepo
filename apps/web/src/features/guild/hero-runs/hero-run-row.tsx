import {
  Collapsible,
  CollapsibleTrigger,
} from "@lootlog/ui/components/collapsible";
import { HeroRowDetails } from "@/features/guild/hero-sightings/hero-row-details";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { getActiveHeroRunners } from "@lootlog/domain/hero-runs";
import { HeroRunProgress } from "./hero-run-progress";
import { cn } from "cn";
import { ChevronDown, MapPin, Radar, Users } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { MemberIdentity } from "@/components/common/member-identity";
import { RelativeTime } from "@/components/common/relative-time";
import { HeroSightingHero } from "@/features/guild/hero-sightings/hero-sighting-hero";
import { HERO_RUN_ROW_CLASS } from "./hero-run-layout";
import {
  HERO_RUN_STATUS_APPEARANCE,
  type HeroRunStatus,
} from "./hero-run-status-appearance";

type HeroRunRowProps = {
  hero: { name: string; lvl: number };
  world: string;
  showWorld: boolean;
  status: HeroRunStatus;
  run: HeroRunResponseDto | undefined;
  sightedMap?: string;
  now: number;
  children?: ReactNode;
};

export const HeroRunRow = ({
  hero,
  world,
  showWorld,
  status,
  run,
  sightedMap,
  now,
  children,
}: HeroRunRowProps) => {
  const { t } = useTranslation();
  const titleId = useId();

  const {
    icon: Icon,
    tileClassName,
    textClassName,
  } = HERO_RUN_STATUS_APPEARANCE[status];

  const unvisited =
    status === "running" && run
      ? run.maps.filter(({ visitedAt }) => visitedAt === null)
      : [];

  const compact = run && status !== "running" && !sightedMap;
  const runners = run ? getActiveHeroRunners(run) : [];

  return (
    <article aria-labelledby={titleId}>
      <Collapsible>
        <div className={HERO_RUN_ROW_CLASS}>
          <span
            aria-hidden="true"
            data-slot="hero-status"
            className={cn(
              "flex max-xl:self-start size-9 items-center justify-center rounded-lg",
              tileClassName,
            )}
          >
            <Icon className="size-[45%]" />
          </span>

          <div
            className={cn(
              "flex min-w-0 flex-col gap-0.5 self-center",
              !compact && "max-xl:col-span-2",
            )}
          >
            <HeroSightingHero
              id={titleId}
              hero={hero}
              world={world}
              showWorld={showWorld}
            />
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-1 leading-5 text-xs text-muted-foreground">
              <span className={cn("font-semibold", textClassName)}>
                {t(`heroRuns.status.${status}`)}
              </span>
              {run && (
                <>
                  <span aria-hidden="true">·</span>
                  <RelativeTime
                    at={
                      status === "running"
                        ? run.startedAt
                        : (run.endedAt ?? run.lastActivityAt)
                    }
                    now={now}
                  />
                </>
              )}
            </span>
          </div>

          <div
            className={cn(
              "flex min-w-0 flex-col gap-1.5 text-xs leading-5 text-muted-foreground empty:hidden xl:col-start-3 xl:row-start-1",
              compact
                ? "max-xl:col-start-3 max-xl:row-start-1 max-xl:self-start"
                : "max-xl:col-start-2 max-xl:col-end-4",
            )}
          >
            {run && (
              <HeroRunProgress run={run} running={status === "running"} />
            )}
            {unvisited.length > 0 && (
              <CollapsibleTrigger className="group/maps -mx-1.5 px-1.5 flex min-h-7 cursor-pointer items-center gap-1.5 self-start rounded-sm focus-ring hover:text-foreground">
                <ChevronDown
                  aria-hidden
                  className="size-3.5 shrink-0 group-data-panel-open/maps:rotate-180"
                />
                {t("heroRuns.left", { count: unvisited.length })}
                <span className="sr-only">{hero.name}</span>
              </CollapsibleTrigger>
            )}
            {sightedMap && (
              <span className="flex min-w-0 items-start gap-1.5 text-signal-timer">
                <Radar aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 break-words">
                  {t("heroRuns.sighted", { map: sightedMap })}
                </span>
              </span>
            )}
          </div>

          <div className="col-start-2 col-end-4 flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 empty:hidden xl:contents">
            {runners.length > 0 && (
              <div className="flex min-w-0 items-start gap-1.5 text-muted-foreground xl:col-start-4 xl:row-start-1">
                <Users aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                <ul
                  aria-label={t("heroRuns.runners")}
                  className="flex min-w-0 flex-wrap gap-x-3"
                >
                  {runners.map(({ member }) => (
                    <li key={member.memberId} className="flex min-w-0">
                      <MemberIdentity
                        display="name"
                        nameClassName="text-xs leading-5 text-foreground whitespace-normal wrap-anywhere"
                        member={{ memberId: member.memberId }}
                        fallback={{
                          name: member.displayName,
                          avatarUrl: member.avatarUrl,
                        }}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {children && (
              <div className="min-w-0 xl:col-start-5 xl:row-start-1 xl:text-right xl:[&>span]:items-end">
                {children}
              </div>
            )}
          </div>
        </div>
        {unvisited.length > 0 && (
          <HeroRowDetails>
            <ul className="grid gap-x-6 gap-y-1 text-xs leading-5 sm:grid-cols-2 xl:grid-cols-3">
              {unvisited.map(({ mapId, name }) => (
                <li
                  key={mapId}
                  className="flex items-start gap-1.5 wrap-anywhere"
                >
                  <MapPin
                    aria-hidden
                    className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                  />
                  {name}
                </li>
              ))}
            </ul>
          </HeroRowDetails>
        )}
      </Collapsible>
    </article>
  );
};
