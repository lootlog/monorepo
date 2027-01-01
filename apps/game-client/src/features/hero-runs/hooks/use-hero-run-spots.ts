import { catalogSpots } from "@lootlog/domain/hero-runs";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { useHeroCatalog } from "./use-hero-catalog";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import type { SpawnSpot } from "../spot-check";

export const useHeroRunSpots = (
  run: HeroRunResponseDto | undefined,
  mapId: number | undefined,
): readonly SpawnSpot[] | undefined => {
  const heroName = run?.hero.name;

  const observed = useObservedWorldMap((state) =>
    heroName ? state.map : null,
  );

  const catalog = useHeroCatalog(heroName);
  const area = catalog.data?.find((item) => item.mapId === mapId);

  if (!heroName) return undefined;

  return (
    (observed && observed.mapId === mapId
      ? catalogSpots(observed, heroName)
      : undefined) ??
    (area && catalogSpots(area, heroName))
  );
};
