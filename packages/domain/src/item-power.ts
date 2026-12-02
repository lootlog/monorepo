export const levelPower = (level: number) => 0.02 * level ** 2 + 2.6 * level;

const RARITY_FACTOR = new Map(
  Object.entries({
    COMMON: 0,
    UNIQUE: 1,
    HEROIC: 2,
    UPGRADED: 2,
    LEGENDARY: 3,
  }),
);

export const rarityPower = (level: number, factor: number) =>
  0.02 * level * Math.ceil((10 * factor) / 3) +
  Math.sign(factor) * (7.8 * factor + 2.6);

export const itemRarityFactor = (rarity: string | null) =>
  RARITY_FACTOR.get(rarity ?? "COMMON") ?? 0;

export const WEAPON_TYPES: ReadonlySet<string> = new Set([
  "ONE_HAND_WEAPON",
  "TWO_HAND_WEAPON",
  "ONE_AND_HALF_HAND_WEAPON",
  "DISTANCE_WEAPON",
  "HELP_WEAPON",
  "WAND_WEAPON",
  "ORB_WEAPON",
]);

const CLASS_POWER = new Map(
  Object.entries({ HELMET: 0.33, BOOTS: 0.3, GLOVES: 0.25, SHIELD: 0.75 }),
);

export const itemClassPower = (type: string | null) =>
  CLASS_POWER.get(type ?? "") ?? 1;
