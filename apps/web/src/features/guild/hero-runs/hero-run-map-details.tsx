import type { HeroRunResponseDto } from "@lootlog/client/main";
import { getHeroRunVisits } from "@lootlog/domain/hero-runs";
import { MapPin } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { HeroVisitDetails } from "./hero-visit-details";

export function HeroRunMapDetails({ run }: { run: HeroRunResponseDto }) {
  const { t } = useTranslation();
  const checkedId = useId();
  const leftId = useId();
  const visits = getHeroRunVisits(run);
  const unvisited = run.maps.filter(({ visitedAt }) => visitedAt === null);

  return (
    <div className="space-y-3 text-xs leading-5">
      {visits.length > 0 && (
        <div>
          <h4 id={checkedId} className="mb-1 font-semibold">
            {t("heroRuns.checked", { count: visits.length })}
          </h4>
          <ul
            aria-labelledby={checkedId}
            className="divide-y divide-sidebar-border"
          >
            {visits.map(({ mapId, name, visitedAt, visitor }) => (
              <li key={mapId} className="py-1">
                <HeroVisitDetails
                  visit={{ mapName: name, visitedAt, member: visitor }}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      {unvisited.length > 0 && (
        <div>
          <h4 id={leftId} className="mb-1 font-semibold">
            {t("heroRuns.left", { count: unvisited.length })}
          </h4>
          <ul
            aria-labelledby={leftId}
            className="grid gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3"
          >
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
        </div>
      )}
    </div>
  );
}
