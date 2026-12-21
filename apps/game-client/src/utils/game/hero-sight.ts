export type TilePosition = { readonly x: number; readonly y: number };

export const isWithinHeroSight = (
  position: TilePosition,
  hero: TilePosition,
  visibility: number,
  marginTiles = 0,
): boolean =>
  visibility <= 0 ||
  Math.max(Math.abs(position.x - hero.x), Math.abs(position.y - hero.y)) <=
    visibility - marginTiles;

const isWithinHeroRadius = (
  position: TilePosition,
  hero: TilePosition,
  radiusTiles: number,
): boolean =>
  (position.x - hero.x) ** 2 + (position.y - hero.y) ** 2 < radiusTiles ** 2;

const REGULAR_HERO_SIGHT_RADIUS_TILES = 12;

export const isNpcInSight = (
  npcType: string,
  npc: TilePosition,
  hero: TilePosition,
  visibility: number,
  marginTiles = 1,
): boolean =>
  npcType === "EVENT_HERO" ||
  (isWithinHeroSight(npc, hero, visibility, marginTiles) &&
    (npcType !== "HERO" ||
      isWithinHeroRadius(
        npc,
        hero,
        REGULAR_HERO_SIGHT_RADIUS_TILES - marginTiles,
      )));
