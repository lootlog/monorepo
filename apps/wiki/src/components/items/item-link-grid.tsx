import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { ItemNameLink } from "@/components/catalog/item-name-link";
import { t } from "@/i18n/messages";

export function ItemLinkGrid({
  items,
}: {
  items: readonly CatalogItemDtoOutput[] | undefined;
}) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(13rem,100%),1fr))] gap-2">
      {items
        ? items.map((item) => (
            <li
              key={item.id}
              className="flex min-w-0 items-center gap-2.5 rounded-lg border border-border/50 bg-card px-2.5 py-2"
            >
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
              <Skeleton className="h-[3.25rem] rounded-lg" />
            </li>
          ))}
    </ul>
  );
}
