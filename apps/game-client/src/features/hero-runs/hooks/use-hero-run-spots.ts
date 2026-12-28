import type { HeroRunResponseDto } from "@lootlog/client/main";
import { catalogSpots, useHeroCatalog } from "./use-hero-catalog";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import type { SpawnSpot } from "../spot-check";

const NO_SPOTS: readonly SpawnSpot[] = [];

export const useHeroRunSpots = (
  run: HeroRunResponseDto | undefined,
  mapId: number | undefined,
): readonly SpawnSpot[] | undefined => {
  const heroName = run?.hero.name;
  const observed = useObservedWorldMap((state) => state.map);
  const catalog = useHeroCatalog(heroName);
  const area = catalog.data?.find((item) => item.mapId === mapId);

  if (!heroName) return undefined;

  const spots =
    (observed && observed.mapId === mapId
      ? catalogSpots(observed, heroName)
      : undefined) ??
    (area && catalogSpots(area, heroName));

  return spots ?? (catalog.isSuccess ? NO_SPOTS : undefined);
};
