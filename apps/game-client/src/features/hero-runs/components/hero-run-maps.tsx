import type { FC } from "react";
import {
  useGetWorldAtlas,
  useGetWorldMap,
  type WorldAtlasArea,
  type HeroRunResponseDto,
} from "@lootlog/client/main";
import { TruncatedText } from "@/components/truncated-text";
import { getFixedT } from "@/i18n/translation";
import { useGameStore } from "@/store/game.store";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import { catalogSpots } from "../hooks/use-hero-catalog";
import { planHeroRunRoute } from "../hero-run-route";
import { HeroRunMapList } from "./hero-run-map-list";
import { HeroRunNextMap } from "./hero-run-next-map";

const indexAtlas = (areas: WorldAtlasArea[]) =>
  new Map(areas.map((area) => [area.mapId, area]));

const t = getFixedT("heroRuns");

export const HeroRunMaps: FC<{
  run: HeroRunResponseDto | undefined;
  heroName: string;
  sightedMap: string | undefined;
  expanded: boolean;
  disabled: boolean;
  onCheck: ((mapId: number) => void) | undefined;
}> = ({ run, heroName, sightedMap, expanded, disabled, onCheck }) => {
  const currentMapId = useGameStore((state) => state.game?.map.id);

  const gateways = useObservedWorldMap((state) =>
    state.map?.mapId === currentMapId ? state.map?.gateways : undefined,
  );

  const { data: catalog } = useGetWorldMap(
    { npcName: heroName },
    { query: { enabled: false } },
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

  const maps =
    run?.maps ??
    catalog?.flatMap((area) =>
      area.mapId !== currentMapId && catalogSpots(area, heroName)?.length
        ? [
            {
              mapId: area.mapId,
              name: area.name,
              visitedAt: null,
              visitedById: null,
            },
          ]
        : [],
    );

  if (!maps?.length) return null;

  const route = planHeroRunRoute(maps, {
    currentMapId,
    gateways,
    atlas,
    sightedMap,
  });

  return (
    <>
      {(searching || !run) && route.next ? (
        <HeroRunNextMap
          next={route.next}
          via={route.via}
          currentMapId={currentMapId}
        />
      ) : searching && !isLoading ? (
        <TruncatedText>{t("unknownRoute")}</TruncatedText>
      ) : null}
      {expanded && run ? (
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
