import type { ScalableItem } from "./item-level-scaling.js";
import { itemStatValue } from "./item-stat.js";
import {
  isUpgradable,
  MAX_UPGRADE_LEVEL,
  type UpgradeLevel,
} from "./item-upgrade.js";

const UPGRADE_COST_FACTORS = new Map(
  Object.entries({
    COMMON: { points: 1, gold: 1 },
    UNIQUE: { points: 10, gold: 10 },
    HEROIC: { points: 100, gold: 30 },
    UPGRADED: { points: undefined, gold: 40 },
    LEGENDARY: { points: 1000, gold: 60 },
  }),
);

const UPGRADE_LEVEL_COST_FACTORS = [0, 1, 2.1, 3.4, 5, 7] as const;

const DEFAULT_ARTISAN_BONUS = 100;

const ESSENCE_COST_MULTIPLIER = 3;

export type ItemUpgradeCost = {
  points: number;
  essence: number;
  gold: number;
};

const NO_UPGRADE_COST: ItemUpgradeCost = {
  points: 0,
  essence: 0,
  gold: 0,
};

export const upgradeGoldCost = (level: number, rarity: string) =>
  Math.round(
    (10 * level + 1300) * level * (UPGRADE_COST_FACTORS.get(rarity)?.gold ?? 0),
  );

export const itemUpgradeCost = (
  item: ScalableItem,
  level: UpgradeLevel,
): ItemUpgradeCost => {
  const rarity = item.rarity ?? "COMMON";
  const factors = UPGRADE_COST_FACTORS.get(rarity);

  if (level === 0 || !factors || !isUpgradable(item)) return NO_UPGRADE_COST;

  const levelFactor = UPGRADE_LEVEL_COST_FACTORS[level];

  const points =
    factors.points === undefined
      ? levelFactor * (150 * item.lvl + 27_000)
      : factors.points * levelFactor * (180 + item.lvl);

  if (level !== MAX_UPGRADE_LEVEL) {
    return { ...NO_UPGRADE_COST, points: Math.round(points) };
  }

  const artisanBonus = Number(
    itemStatValue(item.stat, "artisanbon") ?? DEFAULT_ARTISAN_BONUS,
  );

  const breakdown = ((item.lvl / 10 + 10) * artisanBonus) / 100;

  return {
    points: Math.round(points),
    essence: Math.round(ESSENCE_COST_MULTIPLIER * breakdown),
    gold: upgradeGoldCost(item.lvl, rarity),
  };
};
