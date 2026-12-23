import {
  getGetWorldMapQueryKey,
  useGetWorldMap,
  type HeroRunResponseDto,
} from "@lootlog/client/main";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import type { SpawnSpot } from "../spot-check";

type SpawnArea = {
  readonly mapId: number;
  readonly spawns: readonly {
    readonly name: string;
    readonly kind: string;
    readonly pos: readonly SpawnSpot[];
  }[];
};

const NO_SPOTS: readonly SpawnSpot[] = [];

const findSpots = (
  area: SpawnArea | null | undefined,
  mapId: number | undefined,
  heroName: string | undefined,
): readonly SpawnSpot[] | undefined => {
  if (!area || area.mapId !== mapId) return undefined;

  return area.spawns.find(
    (spawn) => spawn.name === heroName && spawn.kind === "HERO",
  )?.pos;
};

export const useHeroRunSpots = (
  run: HeroRunResponseDto | undefined,
  mapId: number | undefined,
): readonly SpawnSpot[] | undefined => {
  const heroName = run?.hero.name;
  const params = { npcName: heroName };
  const observed = useObservedWorldMap((state) => state.map);

  const catalog = useGetWorldMap(params, {
    query: {
      queryKey: getGetWorldMapQueryKey(params),
      enabled: heroName !== undefined,
      staleTime: 3_600_000,
    },
  });

  const spots =
    findSpots(observed, mapId, heroName) ??
    findSpots(
      catalog.data?.find((area) => area.mapId === mapId),
      mapId,
      heroName,
    );

  return spots ?? (catalog.isSuccess ? NO_SPOTS : undefined);
};
