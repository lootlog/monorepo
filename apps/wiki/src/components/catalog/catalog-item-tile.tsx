import { Link } from "@tanstack/react-router";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import { ItemTile } from "@lootlog/ui/components/item-tile";
import { itemPageLink } from "@/lib/catalog-links";
import { ITEM_TILE_LABELS, itemTileItem } from "@/lib/item-options";
import {
  type ItemUpgrade,
  NO_UPGRADE,
  upgradeItemStat,
} from "@lootlog/domain/item-upgrade";

type CatalogItemTileProps = {
  item: CatalogItemDto;
  upgrade?: ItemUpgrade;
};

export function CatalogItemTile({
  item,
  upgrade = NO_UPGRADE,
}: CatalogItemTileProps) {
  return (
    <ItemTile
      item={itemTileItem(item, upgradeItemStat(item, upgrade))}
      labels={ITEM_TILE_LABELS}
      render={
        <Link
          {...itemPageLink(item, upgrade)}
          className="block rounded-md focus-ring"
        />
      }
    />
  );
}
