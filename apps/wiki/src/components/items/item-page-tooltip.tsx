import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { ItemTileDetails } from "@lootlog/ui/components/item-tile-details";
import type { ItemDisplayValue } from "@lootlog/ui/components/item-stat-utils";
import type { ReactNode } from "react";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import { ITEM_TILE_LABELS } from "@/lib/item-options";

type ItemPageTooltipProps = {
  item: CatalogItemDtoOutput;
  stat: string;
  renderStat: (displayValue: ItemDisplayValue) => ReactNode;
  footerNote?: ReactNode;
};

export function ItemPageTooltip({
  item,
  stat,
  renderStat,
  footerNote,
}: ItemPageTooltipProps) {
  const rarity = resolveItemRarity(item.rarity);

  return (
    <aside
      aria-label={t("item.inGame")}
      className={cn(
        "overflow-hidden rounded-xl border border-[color-mix(in_oklab,var(--item-rarity)_40%,var(--border))] bg-popover",
        ITEM_RARITY_STYLES[rarity].accent,
      )}
    >
      <ItemTileDetails
        color=""
        footerNote={footerNote}
        icon={item.icon}
        labels={ITEM_TILE_LABELS}
        name={item.name}
        rarity={rarity}
        renderStat={renderStat}
        stat={stat}
        type={item.type ?? ""}
      />
    </aside>
  );
}
