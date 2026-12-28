import type { HeroSpotVisitDto } from "@lootlog/client/main";
import { Collapsible } from "@lootlog/ui/components/collapsible";
import {
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { RelativeTime } from "@/components/common/relative-time";
import { HeroRowDetails } from "@/features/guild/hero-sightings/hero-row-details";
import { HeroSightingHero } from "@/features/guild/hero-sightings/hero-sighting-hero";
import { HeroRunDetailsTrigger } from "./hero-run-details-trigger";
import { HeroSpotVisitDetails } from "./hero-spot-visit-details";
import { HERO_RUN_ROW_CLASS } from "./hero-run-layout";

export const HeroSpotVisitRow = ({
  visits,
  showWorld,
  now,
}: {
  visits: HeroSpotVisitDto[];
  showWorld: boolean;
  now: number;
}) => {
  const { t } = useTranslation();
  const [latest, ...others] = visits;

  if (!latest) return null;

  return (
    <li
      data-list-tile
      className={cn(LIST_TILE_RULE_CLASS, LIST_TILE_HOVER_CLASS)}
    >
      <Collapsible>
        <div className={cn(HERO_RUN_ROW_CLASS, "text-xs leading-5")}>
          <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground max-xl:self-start">
            <MapPin aria-hidden className="size-4" />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5 max-xl:col-span-2">
            <HeroSightingHero
              hero={{ name: latest.heroName, lvl: latest.heroLvl }}
              world={latest.world}
              showWorld={showWorld}
            />
            <RelativeTime at={latest.visitedAt} now={now} />
            {others.length > 0 && (
              <HeroRunDetailsTrigger
                label={t("heroRuns.spots.more", { count: others.length })}
                heroName={latest.heroName}
              />
            )}
          </div>
          <div className="col-start-2 col-end-4 min-w-0 xl:col-start-3 xl:col-end-6">
            <HeroSpotVisitDetails visit={latest} />
          </div>
        </div>
        {others.length > 0 && (
          <HeroRowDetails>
            <ul className="divide-y divide-sidebar-border">
              {others.map((visit) => (
                <li
                  key={`${visit.mapId}:${visit.x}:${visit.y}`}
                  className="py-2"
                >
                  <HeroSpotVisitDetails visit={visit} />
                </li>
              ))}
            </ul>
          </HeroRowDetails>
        )}
      </Collapsible>
    </li>
  );
};
