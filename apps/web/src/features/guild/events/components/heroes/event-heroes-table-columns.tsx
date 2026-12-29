import { formatLevel } from "@lootlog/domain/profession";
import { TextLink } from "@lootlog/ui/components/text-link";
import { cn } from "cn";
import type { TFunction } from "i18next";
import type { ColumnDef } from "@tanstack/react-table";
import { Link } from "@tanstack/react-router";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { HeroAvatar } from "../shared/hero-avatar";
import type { EventHeroNpc, EventTimer } from "@/lib/api/event-types";
import { HeroTimerDisplay } from "./hero-timer-display";
import { EventHeroActionsMenu } from "./event-hero-actions-menu";
import type { coreTableFeatures } from "@/lib/tanstack-table-features";
import { EMPTY_VALUE } from "@/constants/empty-value";
import type { MyHeroScore } from "../../utils/my-hero-scores";
import { formatPoints } from "../../utils/format-points";
import {
  getHeroMaps,
  type getHeroMapCoverage,
} from "../../utils/hero-map-coverage";
import { getCoveredMapsColorClassName } from "../../utils/get-map-coverage-color-class-name";

type EventHeroStats = {
  npcId: number | null;
  npcProf: string | null;
  killCount: number;
};

export type EventHeroTableRow = {
  hero: EventHeroNpc;
  stats?: EventHeroStats;
  timer?: EventTimer;
  score?: MyHeroScore;
  coverage?: ReturnType<typeof getHeroMapCoverage>;
};

type CreateEventHeroesTableColumnsOptions = {
  canManage: boolean;
  eventId: string;
  guildId: string;
  onRequestDeleteHero: (hero: EventHeroNpc) => void;
  onEditHero: (hero: EventHeroNpc) => void;
  onManageMaps: (hero: EventHeroNpc) => void;
  showStandings?: boolean;
  t: TFunction;
};

export const createEventHeroesTableColumns = ({
  canManage,
  eventId,
  guildId,
  onRequestDeleteHero,
  onEditHero,
  onManageMaps,
  showStandings = false,
  t,
}: CreateEventHeroesTableColumnsOptions): ColumnDef<
  typeof coreTableFeatures,
  EventHeroTableRow
>[] => {
  const columns: ColumnDef<typeof coreTableFeatures, EventHeroTableRow>[] = [
    {
      id: "hero",
      header: t("events.heroes.columns.hero"),
      cell: ({ row }) => {
        const { hero, stats } = row.original;

        const npcLevel = hero.npcLvl
          ? formatLevel(hero.npcLvl, stats?.npcProf)
          : null;

        return (
          <TextLink
            className="flex min-w-0 items-center gap-2.5 text-sm"
            render=<Link
              to="/$guildId/events/$eventId/heroes/$heroId"
              params={{ guildId, eventId, heroId: hero.id }}
            />
          >
            <HeroAvatar passive hero={hero} />

            <div className="min-w-0 flex-1">
              <span className="block text-balance whitespace-normal wrap-anywhere text-sm font-semibold leading-tight">
                {hero.npcName}
                {npcLevel ? (
                  <span className="ml-1.5 inline-block whitespace-nowrap text-xs font-normal text-muted-foreground">
                    {npcLevel}
                  </span>
                ) : null}
              </span>
              {!showStandings && (
                <div className="mt-1 text-xs leading-none text-muted-foreground">
                  {t("events.heroes.columns.idValue", {
                    id: hero.npcId ?? EMPTY_VALUE,
                  })}
                </div>
              )}
            </div>
          </TextLink>
        );
      },
    },
    {
      id: "timer",
      header: t("events.heroes.columns.timer"),
      cell: ({ row }) => (
        <div className="flex justify-end">
          <HeroTimerDisplay timer={row.original.timer} t={t} />
        </div>
      ),
    },
    {
      id: "maps",
      header: t("events.heroes.columns.maps"),
      cell: ({ row }) => {
        const { hero, coverage } = row.original;
        const total = getHeroMaps(hero).length;

        return coverage?.known && total > 0 ? (
          <span
            className={cn(
              "font-medium tabular-nums",
              getCoveredMapsColorClassName(coverage.covered, total),
            )}
            title={t("events.heroes.coverage", {
              covered: coverage.covered,
              count: total,
            })}
          >
            {coverage.covered}/{total}
          </span>
        ) : (
          <span className="font-medium tabular-nums">{total}</span>
        );
      },
    },
    {
      id: "kills",
      header: t("events.heroes.columns.kills"),
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {row.original.stats?.killCount ?? 0}
        </span>
      ),
    },
  ];

  if (showStandings) {
    const mineColumn: ColumnDef<typeof coreTableFeatures, EventHeroTableRow> = {
      id: "mine",
      header: t("events.heroes.columns.mine"),
      cell: ({ row }) => {
        const score = row.original.score;

        if (!score) {
          return (
            <span className="flex justify-end">
              <Skeleton className="h-4 w-16" />
            </span>
          );
        }

        return score.place === undefined ? (
          <span className="text-muted-foreground">{EMPTY_VALUE}</span>
        ) : (
          <span className="flex flex-col items-end">
            <span className="text-sm font-semibold tabular-nums">
              {t("events.score.place", { place: score.place })}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {t("events.score.pointsValue", {
                points: formatPoints(score.points),
              })}
            </span>
          </span>
        );
      },
    };

    columns.splice(2, 0, mineColumn);
  }

  if (canManage) {
    columns.push({
      id: "actions",
      header: () => (
        <span className="sr-only">{t("events.heroes.columns.actions")}</span>
      ),
      cell: ({ row }) => (
        <div className="flex justify-end">
          <EventHeroActionsMenu
            hero={row.original.hero}
            onEditHero={onEditHero}
            onManageMaps={onManageMaps}
            onRequestDeleteHero={onRequestDeleteHero}
          />
        </div>
      ),
    });
  }

  return columns;
};
