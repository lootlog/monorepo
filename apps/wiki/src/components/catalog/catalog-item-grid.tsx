import type {
  CatalogDropSourceDtoOutput,
  CatalogItemDtoOutput,
} from "@lootlog/client/catalog";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { TooltipProvider } from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import {
  ITEM_ROW_SKELETON_CLASS,
  useItemListClass,
} from "@/lib/item-list-layout";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { CatalogItemCard } from "./catalog-item-card";
import type { AttackSpeedRanking } from "./item-attack-speed";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";

type CatalogItemGridProps = {
  items: readonly CatalogItemDtoOutput[] | undefined;
  isError: boolean;
  placeholders: number;
  emptyLabel: string;
  showSource?: boolean;
  highlight?: string;
  maxLevel?: number;
  attackSpeed?: AttackSpeedRanking;
  dropRateOf?: Pick<CatalogDropSourceDtoOutput, "name" | "type">;
  isStale?: boolean;
  appendedFrom?: number;
};

export function CatalogItemGrid({
  items,
  isError,
  placeholders,
  emptyLabel,
  showSource,
  highlight,
  maxLevel,
  attackSpeed,
  dropRateOf,
  isStale = false,
  appendedFrom,
}: CatalogItemGridProps) {
  const listClass = useItemListClass();

  if (isError) {
    return (
      <ErrorNotice className={LIST_TILE_INSET_CLASS}>
        {t("catalog.loadError")}
      </ErrorNotice>
    );
  }

  if (!items) {
    return (
      <div className={listClass} aria-busy="true">
        {Array.from({ length: placeholders }, (_, index) => (
          <Skeleton
            key={index}
            className={cn(
              ITEM_ROW_SKELETON_CLASS,
              showSource === false ? "h-12" : "h-16",
            )}
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className={cn("text-sm text-muted-foreground", LIST_TILE_INSET_CLASS)}>
        {emptyLabel}
      </p>
    );
  }

  return (
    <TooltipProvider delay={100}>
      <ul
        aria-busy={isStale || undefined}
        className={cn(
          listClass,
          "transition-opacity duration-200 motion-reduce:transition-none",
          isStale && "opacity-60",
        )}
      >
        {items.map((item, index) => (
          <li
            key={item.id}
            className={cn(
              appendedFrom !== undefined &&
                index >= appendedFrom &&
                "animate-rise-in motion-reduce:animate-none",
            )}
          >
            <CatalogItemCard
              item={item}
              showSource={showSource}
              highlight={highlight}
              maxLevel={maxLevel}
              attackSpeed={attackSpeed}
              dropRateOf={dropRateOf}
            />
          </li>
        ))}
      </ul>
    </TooltipProvider>
  );
}
