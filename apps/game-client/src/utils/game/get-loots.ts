import type { CreateLootDtoLootsItem } from "@lootlog/client/main";
import type { ItemEvent, LootEvent } from "@lootlog/margonem/game-events";
import { itemStatValue } from "@lootlog/domain/item-stat";

export const getLoot = (
  items: ItemEvent = {},
  loot: LootEvent,
): CreateLootDtoLootsItem[] => {
  const { states } = loot;

  if (!states) return [];
  const loots: CreateLootDtoLootsItem[] = [];

  for (const key of Object.keys(items)) {
    if (!Object.hasOwn(states, key)) continue;
    const item = items[key];

    if (!item || (item.loc !== "l" && item.loc !== "k")) continue;
    const rarity = itemStatValue(item.stat, "rarity");

    if (!rarity || rarity === "common") continue;
    const { hid, icon, name, pr, prc, stat, cl, tpl, own } = item;
    loots.push({ id: tpl, hid, icon, name, own, pr, prc, stat, cl });
  }

  return loots;
};
