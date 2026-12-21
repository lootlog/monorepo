import type { CatalogItemDto } from "@lootlog/client/catalog";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { itemForCharacter } from "@lootlog/domain/elastic-level";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import {
  EQUIPMENT_SLOTS,
  type EquipmentSlotId,
  handsFit,
} from "@lootlog/domain/equipment-slots";
import {
  findRequirementIssues,
  type ItemRequirementIssue,
} from "@/lib/item-stat-totals";
import {
  type ItemUpgrade,
  NO_UPGRADE,
  reforgeItem,
  upgradeItemStat,
} from "@lootlog/domain/item-upgrade";
import { keepFittingSymbol, useSocketCatalog } from "@/hooks/use-socket-items";
import { useCatalogItemsById } from "@/hooks/use-catalog-items-by-id";

type WornItemIssue = ItemRequirementIssue | "hands";

export type WornItem = {
  item: CatalogItemDto;
  dropped: CatalogItemDto;
  upgrade: ItemUpgrade;
  issues: readonly WornItemIssue[];
};

export const useSetCatalogItems = (set: EquipmentSet) =>
  useCatalogItemsById(Object.values(set.items));

export type SetItems = {
  set: EquipmentSet;
  itemsById: ReadonlyMap<number, CatalogItemDto>;
  symbols: Parameters<typeof keepFittingSymbol>[2];
};

export const hasSocketSymbol = (set: EquipmentSet) =>
  Object.values(set.upgrades).some((upgrade) => upgrade?.symbol !== undefined);

const useSetItems = (set: EquipmentSet) => {
  const { items: symbols } = useSocketCatalog(hasSocketSymbol(set));

  return { set, symbols, ...useSetCatalogItems(set) };
};

const wornIn = (
  { set, itemsById, symbols }: SetItems,
  slotId: EquipmentSlotId,
): WornItem | undefined => {
  const itemId: EquipmentSet["items"][EquipmentSlotId] = set.items[slotId];
  const item = itemId === undefined ? undefined : itemsById.get(itemId);

  if (!item) return undefined;

  const looted = itemForCharacter(item, set.level);

  const upgrade = keepFittingSymbol(
    looted,
    set.upgrades[slotId] ?? NO_UPGRADE,
    symbols,
  );

  const stat = upgradeItemStat(looted, upgrade);

  const weaponId = slotId === "secondary" ? set.items.weapon : undefined;
  const weapon = weaponId === undefined ? undefined : itemsById.get(weaponId);

  return {
    item: { ...reforgeItem(looted, upgrade.reforge), stat },
    dropped: looted,
    upgrade,
    issues: [
      ...findRequirementIssues(stat, set),
      ...(weapon && !handsFit(weapon.type, item.type)
        ? (["hands"] as const)
        : []),
    ],
  };
};

export const wornItemsOf = (setItems: SetItems) =>
  new Map(
    EQUIPMENT_SLOTS.flatMap(({ id }) => {
      const worn = wornIn(setItems, id);

      return worn ? [[id, worn] as const] : [];
    }),
  );

export const useSetWornItems = (set: EquipmentSet) => {
  const setItems = useSetItems(set);

  return {
    wornItems: wornItemsOf(setItems),
    isLoaded: setItems.isLoaded,
    isError: setItems.isError,
  };
};

export const useWornItems = (): Map<EquipmentSlotId, WornItem> =>
  wornItemsOf(useSetItems(useEquipmentSet().set));

export const useLoadedWornItems = () => useSetWornItems(useEquipmentSet().set);

export const useWornItem = (slotId: EquipmentSlotId | undefined) => {
  const setItems = useSetItems(useEquipmentSet().set);

  return slotId === undefined ? undefined : wornIn(setItems, slotId);
};
