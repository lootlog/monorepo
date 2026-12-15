import { Link } from "@tanstack/react-router";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { ItemTile } from "@lootlog/ui/components/item-tile";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { itemPageLink } from "@/lib/catalog-links";
import { ITEM_TILE_LABELS } from "@/lib/item-options";
import {
  type ItemUpgrade,
  NO_UPGRADE,
  upgradeItemStat,
} from "@lootlog/domain/item-upgrade";

type CatalogItemTileProps = {
  item: CatalogItemDtoOutput;
  upgrade?: ItemUpgrade;
};

export function CatalogItemTile({
  item,
  upgrade = NO_UPGRADE,
}: CatalogItemTileProps) {
  return (
    <ItemTile
      item={{
        icon: item.icon,
        name: item.name,
        rarity: resolveItemRarity(item.rarity),
        stat: upgradeItemStat(item, upgrade),
        type: item.type,
      }}
      labels={ITEM_TILE_LABELS}
      render={
        <Link
          {...itemPageLink(item, upgrade)}
          className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      }
    />
  );
}
