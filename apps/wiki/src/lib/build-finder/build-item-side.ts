import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { itemForCharacter } from "@lootlog/domain/elastic-level";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { type ItemUpgrade, reforgeItem } from "@lootlog/domain/item-upgrade";
import type { BuildSlotId } from "./build-pool";

export type BuildItemSide = {
  item: CatalogItemDtoOutput | undefined;
  upgrade: ItemUpgrade | undefined;
};

export const buildItemSide = (
  set: EquipmentSet,
  slotId: BuildSlotId,
  itemsById: ReadonlyMap<number, CatalogItemDtoOutput>,
): BuildItemSide => {
  const itemId = set.items[slotId];
  const item = itemId === undefined ? undefined : itemsById.get(itemId);

  return {
    item:
      item &&
      reforgeItem(
        itemForCharacter(item, set.level),
        set.upgrades[slotId]?.reforge,
      ),
    upgrade: set.upgrades[slotId],
  };
};
