import { formatLevel } from "@lootlog/domain/profession";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import {
  getListTileLinkClassName,
  LIST_TILE_ACTIONS_CLASS,
  LIST_TILE_HOVER_CLASS,
  LIST_TILE_RULE_CLASS,
  WORKSPACE_LIST_TITLE_CLASS,
  WORKSPACE_LIST_META_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { EventHeroNpc } from "@/lib/api/event-types";
import { HeroAvatar } from "../shared/hero-avatar";
import { EventHeroActionsMenu } from "./event-hero-actions-menu";
import { getHeroMaps } from "../../utils/hero-map-coverage";
import type { EventHeroTableRow } from "./event-heroes-table-columns";
import { formatPoints } from "../../utils/format-points";
import { HeroTimerDisplay } from "./hero-timer-display";

type EventHeroTilesProps = {
  rows: EventHeroTableRow[];
  guildId: string;
  eventId: string;
  canManage: boolean;
  showStandings: boolean;
  onEditHero: (hero: EventHeroNpc) => void;
  onManageMaps: (hero: EventHeroNpc) => void;
  onRequestDeleteHero: (hero: EventHeroNpc) => void;
};

export const EventHeroTiles = ({
  rows,
  guildId,
  eventId,
  canManage,
  showStandings,
  onEditHero,
  onManageMaps,
  onRequestDeleteHero,
}: EventHeroTilesProps) => {
  const { t } = useTranslation();

  return (
    <ul>
      {rows.map(({ hero, stats, timer, score, coverage }) => {
        const mapCount = getHeroMaps(hero).length;

        const npcLevel = hero.npcLvl
          ? formatLevel(hero.npcLvl, stats?.npcProf)
          : null;

        const maps =
          coverage?.known && mapCount > 0
            ? t("events.heroes.coverage", {
                covered: coverage.covered,
                count: mapCount,
              })
            : t("events.maps.mapCount", { count: mapCount });

        return (
          <li
            key={hero.id}
            data-list-tile
            className={cn(
              "flex min-h-16 items-center",
              LIST_TILE_RULE_CLASS,
              LIST_TILE_HOVER_CLASS,
            )}
          >
            <Link
              to="/$guildId/events/$eventId/heroes/$heroId"
              params={{ guildId, eventId, heroId: hero.id }}
              className={getListTileLinkClassName(canManage)}
            >
              <HeroAvatar passive hero={hero} />
              <span className="grid min-w-0 flex-1 items-center gap-x-3 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_auto]">
                <span
                  className={cn(WORKSPACE_LIST_TITLE_CLASS, "text-balance")}
                >
                  {hero.npcName}
                  {npcLevel && (
                    <span className="ml-1.5 inline-block text-xs font-normal whitespace-nowrap text-muted-foreground">
                      {npcLevel}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    WORKSPACE_LIST_META_CLASS,
                    "tabular-nums sm:col-start-1",
                  )}
                >
                  {maps} ·{" "}
                  {t("events.heroes.killCount", {
                    count: stats?.killCount ?? 0,
                  })}
                </span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:flex-col sm:items-end">
                  <HeroTimerDisplay timer={timer} t={t} />
                  {showStandings && score?.place !== undefined && (
                    <span className="text-xs tabular-nums text-muted-foreground">
                      <span className="sr-only">
                        {t("events.heroes.columns.mine")}{" "}
                      </span>
                      {t("events.score.place", { place: score.place })} ·{" "}
                      {t("events.score.pointsValue", {
                        points: formatPoints(score.points),
                      })}
                    </span>
                  )}
                </span>
              </span>
            </Link>
            {canManage && (
              <div className={LIST_TILE_ACTIONS_CLASS}>
                <EventHeroActionsMenu
                  hero={hero}
                  onEditHero={onEditHero}
                  onManageMaps={onManageMaps}
                  onRequestDeleteHero={onRequestDeleteHero}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};
