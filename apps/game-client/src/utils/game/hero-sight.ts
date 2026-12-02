type TilePosition = { readonly x: number; readonly y: number };

export const isWithinHeroSight = (
  position: TilePosition,
  hero: TilePosition,
  visibility: number,
  marginTiles = 0,
): boolean =>
  visibility <= 0 ||
  Math.max(Math.abs(position.x - hero.x), Math.abs(position.y - hero.y)) <=
    visibility - marginTiles;
