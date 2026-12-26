import type { HeroRunResponseDto } from "@lootlog/client/main";
import {
  countVisitedMaps,
  getActiveHeroRunners,
} from "@lootlog/domain/hero-runs";
import { Progress } from "@lootlog/ui/components/progress";
import { cn } from "cn";
import { Radar } from "lucide-react";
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

  const checked = run ? countVisitedMaps(run) : 0;

  const unvisited =
    status === "running" && run
      ? run.maps.filter(({ visitedAt }) => visitedAt === null)
      : [];

  return (
    <article aria-labelledby={titleId} className={HERO_RUN_ROW_CLASS}>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-9 items-center justify-center rounded-lg",
          tileClassName,
        )}
      >
        <Icon className="size-[45%]" />
      </span>

      <div className="flex min-w-0 flex-col gap-0.5 self-center">
        <HeroSightingHero
          id={titleId}
          hero={hero}
          world={world}
          showWorld={showWorld}
        />
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1 text-xs text-muted-foreground">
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

      <div className="col-start-2 flex min-w-0 flex-col gap-1 text-xs text-muted-foreground empty:hidden xl:col-start-3">
        {run && (
          <span className="text-sm font-medium text-foreground tabular-nums">
            {t("heroRuns.progress", {
              checked,
              total: run.maps.length,
            })}
          </span>
        )}
        {status === "running" && run && run.maps.length > 0 && (
          <Progress
            aria-label={t("heroRuns.progress", {
              checked,
              total: run.maps.length,
            })}
            value={checked}
            max={run.maps.length}
          />
        )}
        {unvisited.length > 0 && (
          <span className="line-clamp-2 break-words">
            {t("heroRuns.left", {
              maps: unvisited.map(({ name }) => name).join(", "),
            })}
          </span>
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

      <div
        className={cn(
          "col-start-2 min-w-0 empty:hidden xl:col-start-4",
          !run &&
            "xl:col-span-2 xl:justify-self-end xl:text-right xl:[&>span]:items-end",
        )}
      >
        {children}
      </div>

      {run && (
        <ul
          aria-label={t("heroRuns.runners")}
          className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 empty:hidden xl:col-start-5"
        >
          {getActiveHeroRunners(run).map(({ member }) => (
            <li key={member.memberId} className="flex min-w-0">
              <MemberIdentity
                member={{ memberId: member.memberId }}
                fallback={{
                  name: member.displayName,
                  avatarUrl: member.avatarUrl,
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </article>
  );
};
