import { DisplayItemRarity } from "@lootlog/domain/item-rarity";
import type { ItemsSearch } from "@/lib/items-search";

export const ITEM_QUICK_SEARCHES = [
  {
    id: "titanLegendaries",
    search: { rarities: DisplayItemRarity.LEGENDARY, bosses: "TITAN" },
  },
  {
    id: "colossusLegendaries",
    search: { rarities: DisplayItemRarity.LEGENDARY, bosses: "COLOSSUS" },
  },
  {
    id: "highLevelLegendaries",
    search: { rarities: DisplayItemRarity.LEGENDARY, minLevel: 250 },
  },
  {
    id: "fastestTrackerItems",
    search: { professions: "t", sort: "attackSpeed:desc" },
  },
] as const satisfies ReadonlyArray<{
  id: string;
  search: Partial<ItemsSearch>;
}>;
