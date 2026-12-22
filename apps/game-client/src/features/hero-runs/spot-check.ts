import { isNpcInSight, type TilePosition } from "@/utils/game/hero-sight";

export type SpawnSpot = readonly number[];

export const dropSeenSpots = (
  spots: readonly SpawnSpot[],
  hero: TilePosition,
  visibility: number,
): readonly SpawnSpot[] => {
  const unseen = spots.filter(
    ([x = 0, y = 0]) => !isNpcInSight("HERO", { x, y }, hero, visibility, 0),
  );

  return unseen.length === spots.length ? spots : unseen;
};
