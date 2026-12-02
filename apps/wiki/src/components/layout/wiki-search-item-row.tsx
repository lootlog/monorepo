import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { CommandItem } from "@lootlog/ui/components/command";
import { ItemImage } from "@lootlog/ui/components/item-image";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { HighlightedText } from "@/components/highlighted-text";
import { t } from "@/i18n/messages";
import { ITEM_TILE_LABELS } from "@/lib/item-options";

export function WikiSearchItemRow({
  item,
  query,
  disabled,
  className,
  onSelect,
}: {
  item: CatalogItemDtoOutput;
  query: string;
  disabled: boolean;
  className: string;
  onSelect: () => void;
}) {
  const rarity = resolveItemRarity(item.rarity);
  const typeLabel = item.type ? ITEM_TILE_LABELS.type[item.type] : undefined;

  return (
    <CommandItem
      value={`item-${item.id}`}
      disabled={disabled}
      onSelect={onSelect}
      className={className}
    >
      <ItemImage icon={item.icon} rarity={rarity} className="shrink-0" />
      <span className="flex min-w-0 flex-col">
        <span
          className={cn(
            "truncate font-medium",
            ITEM_RARITY_STYLES[rarity].label,
          )}
        >
          <HighlightedText text={item.name} query={query} />
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {[
            typeLabel,
            item.lvl > 0
              ? t("common.levelShort", { level: item.lvl })
              : undefined,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    </CommandItem>
  );
}
