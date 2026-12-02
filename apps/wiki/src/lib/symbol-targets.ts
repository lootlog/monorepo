import { itemStatValue } from "@lootlog/domain/item-stat";
import { getItemTypeByCl } from "@lootlog/domain/item-type";
import { type ItemsSearch, joinList, readLevel } from "@/lib/items-search";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";

export const symbolTargetsSearch = (symbolStat: string): ItemsSearch => {
  const types = (itemStatValue(symbolStat, "target_class") ?? "")
    .split(",")
    .map((cl) => getItemTypeByCl(Number(cl)))
    .filter((type) => type !== undefined);

  return {
    ...EMPTY_ITEMS_SEARCH,
    scope: "equipment",
    types: joinList([...new Set(types)]),
    stats: "socket_content",
    minLevel: readLevel(itemStatValue(symbolStat, "target_min_lvl") ?? ""),
    maxLevel: readLevel(itemStatValue(symbolStat, "target_max_lvl") ?? ""),
  };
};
