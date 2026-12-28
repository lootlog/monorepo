import type { FC } from "react";
import { cn } from "cn";
import { Check, Circle } from "lucide-react";
import {
  useGetWorldAtlas,
  type WorldAtlasArea,
  type HeroRunResponseDto,
} from "@lootlog/client/main";
import { TruncatedText } from "@/components/truncated-text";
import { IconButton } from "@/components/ui/icon-button";
import { getFixedT } from "@/i18n/translation";
import { useGameStore } from "@/store/game.store";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import { planHeroRunRoute } from "../hero-run-route";
import { catalogSpots, useHeroCatalog } from "../hooks/use-hero-catalog";
import { HeroRunNextMap } from "./hero-run-next-map";

const indexAtlas = (areas: WorldAtlasArea[]) =>
  new Map(areas.map((area) => [area.mapId, area]));

const t = getFixedT("heroRuns");

export const HeroRunMaps: FC<{
  run: HeroRunResponseDto | undefined;
  sightedMap: string | undefined;
  expanded: boolean;
  disabled: boolean;
  onCheck: ((mapId: number) => void) | undefined;
}> = ({ run, sightedMap, expanded, disabled, onCheck }) => {
  const currentMapId = useGameStore((state) => state.game?.map.id);

  const gateways = useObservedWorldMap((state) =>
    state.map?.mapId === currentMapId ? state.map?.gateways : undefined,
  );

  const searching =
    !!onCheck && run?.maps.some((map) => map.visitedAt === null);

  const { data: atlas, isLoading } = useGetWorldAtlas({
    query: {
      enabled: !!searching && currentMapId !== undefined,
      select: indexAtlas,
      staleTime: 60 * 60 * 1000,
      retry: false,
    },
  });

  const catalog = useHeroCatalog(expanded ? run?.hero.name : undefined);

  if (!run)
    return (
      <span className="ll:font-normal ll:text-muted-foreground">
        {t("mapsAfterStart")}
      </span>
    );

  const areas = new Map(catalog.data?.map((area) => [area.mapId, area]));

  const route = planHeroRunRoute(run.maps, {
    currentMapId,
    gateways,
    atlas: searching ? atlas : undefined,
    sightedMap,
  });

  return (
    <>
      {searching && route.next ? (
        <HeroRunNextMap
          next={route.next}
          via={route.via}
          currentMapId={currentMapId}
        />
      ) : searching && !isLoading ? (
        <TruncatedText>{t("unknownRoute")}</TruncatedText>
      ) : null}
      {expanded ? (
        <ul className="ll:m-0 ll:flex ll:list-none ll:flex-col ll:p-0">
          {route.maps.map(({ mapId, name, visitedAt }) => {
            const area = areas.get(mapId);
            const spots = area && catalogSpots(area, run.hero.name);
            const checked = visitedAt !== null;
            const Icon = checked ? Check : Circle;

            return (
              <li
                key={mapId}
                className={cn(
                  "ll:flex ll:min-h-6 ll:min-w-0 ll:items-center ll:gap-1 ll:font-normal",
                  checked && "ll:text-muted-foreground",
                  name === sightedMap && "ll:text-amber-300",
                  mapId === currentMapId && "ll:font-semibold",
                )}
              >
                {onCheck && !checked ? (
                  <IconButton
                    label={t("actions.checkMap", { map: name })}
                    disabled={disabled}
                    onClick={() => onCheck(mapId)}
                  >
                    <Icon aria-hidden="true" className="ll:size-3" />
                  </IconButton>
                ) : (
                  <Icon
                    role="img"
                    aria-label={t(checked ? "map.checked" : "map.unchecked")}
                    className="ll:mx-1.5 ll:size-3 ll:shrink-0"
                  />
                )}
                <TruncatedText className="ll:flex-1">{name}</TruncatedText>
                <span className="ll:flex ll:max-w-[55%] ll:flex-wrap ll:justify-end ll:gap-x-1 ll:tabular-nums">
                  {spots?.map(([x, y]) => (
                    <span key={`${x}:${y}`} className="ll:whitespace-nowrap">
                      {t("visits.coordinates", { x, y })}
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
  );
};
