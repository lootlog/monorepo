import type { FC } from "react";
import {
  useGetWorldAtlas,
  type WorldAtlasArea,
  type HeroRunResponseDto,
} from "@lootlog/client/main";
import { TruncatedText } from "@/components/truncated-text";
import { getFixedT } from "@/i18n/translation";
import { useGameStore } from "@/store/game.store";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import { planHeroRunRoute } from "../hero-run-route";
import { HeroRunMapList } from "./hero-run-map-list";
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

  if (!run)
    return (
      <span className="ll:font-normal ll:text-muted-foreground">
        {t("mapsAfterStart")}
      </span>
    );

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
        <HeroRunMapList
          key={`${run.guildId}:${run.id}:${!!onCheck}`}
          run={run}
          maps={route.maps}
          currentMapId={currentMapId}
          sightedMap={sightedMap}
          disabled={disabled}
          onCheck={onCheck}
        />
      ) : null}
    </>
  );
};
