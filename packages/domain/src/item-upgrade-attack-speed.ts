import { maxBy } from "es-toolkit";
import { itemAttackSpeed } from "./attack-speed.js";
import type { ScalableItem } from "./item-level-scaling.js";
import { itemStatValue } from "./item-stat.js";
import {
  bonusPool,
  isUpgradable,
  type ItemUpgrade,
  MAX_UPGRADE_LEVEL,
  NO_UPGRADE,
  type UpgradeBonusKey,
  upgradeItemStat,
} from "./item-upgrade.js";

const ATTACK_SPEED_BONUSES: ReadonlyArray<UpgradeBonusKey> = ["sa", "dz", "da"];

export const itemStatAttackSpeed = (stat: string) =>
  itemAttackSpeed(
    Object.fromEntries(
      ATTACK_SPEED_BONUSES.map((key) => [
        key,
        Number(itemStatValue(stat, key) ?? 0),
      ]),
    ),
  );

export const attackSpeedUpgrade = (item: ScalableItem): ItemUpgrade => {
  if (!isUpgradable(item)) return NO_UPGRADE;

  const pool = bonusPool(item) ?? [];

  const upgrades: ItemUpgrade[] = [
    { level: MAX_UPGRADE_LEVEL },
    ...ATTACK_SPEED_BONUSES.flatMap((bonus): ItemUpgrade[] =>
      pool.includes(bonus) ? [{ level: MAX_UPGRADE_LEVEL, bonus }] : [],
    ),
  ];

  return (
    maxBy(upgrades, (upgrade) =>
      itemStatAttackSpeed(upgradeItemStat(item, upgrade)),
    ) ?? NO_UPGRADE
  );
};

export const upgradedAttackSpeed = (item: ScalableItem) =>
  itemStatAttackSpeed(upgradeItemStat(item, attackSpeedUpgrade(item)));
