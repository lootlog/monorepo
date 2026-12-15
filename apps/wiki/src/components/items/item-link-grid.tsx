import { cn } from "cn";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { ItemNameLink } from "@/components/catalog/item-name-link";
import { t } from "@/i18n/messages";
import {
  ITEM_GRID_CLASS,
  ITEM_ROW_CLASS,
  ITEM_ROW_SKELETON_CLASS,
} from "@/lib/item-list-layout";

export function ItemLinkGrid({
  items,
}: {
  items: readonly CatalogItemDtoOutput[] | undefined;
}) {
  return (
    <ul
      className={cn(
        ITEM_GRID_CLASS,
        "grid-cols-[repeat(auto-fill,minmax(min(13rem,100%),1fr))]",
      )}
    >
      {items
        ? items.map((item) => (
            <li key={item.id} data-list-tile className={ITEM_ROW_CLASS}>
              <CatalogItemTile item={item} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <ItemNameLink item={item} highlight="" />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {t("common.levelShort", { level: item.lvl })}
                </span>
              </span>
            </li>
          ))
        : Array.from({ length: 6 }, (_, index) => (
            <li key={index}>
              <div className={ITEM_ROW_CLASS}>
                <Skeleton className={ITEM_ROW_SKELETON_CLASS} />
              </div>
            </li>
          ))}
    </ul>
  );
}
