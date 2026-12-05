import type { EquipmentSet } from "./equipment-set.js";
import { findEquipmentSlot } from "./equipment-slots.js";
import { itemStatValue } from "./item-stat.js";
import { getItemTypeByCl } from "./item-type.js";
import { isCrafted, type ItemUpgrade } from "./item-upgrade.js";
import { decodeItemUpgrade } from "./item-upgrade-link.js";

export type WornItem = {
  tpl: number;
  cl: number;
  stat: string;
};

const firstToken = (value: string | undefined) => value?.split(",")[0];

const socketBonus = (stat: string) =>
  firstToken(
    itemStatValue(stat, "socket_injection_legbon") ??
      itemStatValue(stat, "socket_fleeting_legbon"),
  );

const instanceLevel = (stat: string) => Number(itemStatValue(stat, "lvl"));

const wornItemUpgrade = (
  stat: string,
  baseLevel?: number,
): ItemUpgrade | undefined => {
  const reforge = baseLevel === undefined ? 0 : instanceLevel(stat) - baseLevel;

  return decodeItemUpgrade({
    level: itemStatValue(stat, "enhancement_upgrade_lvl"),
    bonus: firstToken(itemStatValue(stat, "bonus")),
    symbol: socketBonus(stat),
    reforge: reforge > 0 ? String(reforge) : undefined,
  });
};

export const wornEquipment = (
  worn: readonly WornItem[],
  baseLevelOf: (tpl: number) => number | undefined = () => undefined,
): Pick<EquipmentSet, "items" | "upgrades"> => {
  const items: EquipmentSet["items"] = {};
  const upgrades: EquipmentSet["upgrades"] = {};

  for (const item of worn) {
    const slot = findEquipmentSlot(getItemTypeByCl(item.cl));

    if (!slot || items[slot.id] !== undefined) continue;

    items[slot.id] = item.tpl;

    const upgrade = wornItemUpgrade(item.stat, baseLevelOf(item.tpl));

    if (upgrade && isCrafted(upgrade)) upgrades[slot.id] = upgrade;
  }

  return { items, upgrades };
};
