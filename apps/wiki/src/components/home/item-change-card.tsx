import { cn } from "cn";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { ItemNameLink } from "@/components/catalog/item-name-link";
import { t } from "@/i18n/messages";
import {
  countRevisionChanges,
  formatRevisionDays,
} from "@/lib/item-revision-changes";
import { ITEM_ROW_CLASS } from "@/lib/item-list-layout";
import { LIST_TILE_HOVER_CLASS } from "@lootlog/ui/lib/list-tile";

export function ItemChangeCard({ item }: { item: CatalogItemDtoOutput }) {
  const latest = item.revisions.at(-1);

  if (!latest) return null;

  return (
    <article
      data-list-tile
      className={cn(ITEM_ROW_CLASS, LIST_TILE_HOVER_CLASS)}
    >
      <CatalogItemTile item={item} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <ItemNameLink item={item} highlight="" />
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <time dateTime={latest.changedBy} className="tabular-nums">
            {formatRevisionDays(latest)}
          </time>
          <span className="tabular-nums">
            {t("revisions.changeCount", {
              count: countRevisionChanges(latest),
            })}
          </span>
        </div>
      </div>
    </article>
  );
}
