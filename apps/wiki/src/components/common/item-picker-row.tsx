import { Check } from "lucide-react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { CommandItem } from "@lootlog/ui/components/command";
import { ItemTile } from "@lootlog/ui/components/item-tile";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { ItemDamageTypes } from "@/components/catalog/item-damage-types";
import { ItemEvent } from "@/components/catalog/item-event";
import { ItemRetired } from "@/components/catalog/item-retired";
import { ItemLegendaryBonus } from "@/components/catalog/item-legendary-bonus";
import { HighlightedText } from "@/components/highlighted-text";
import { useItemForCharacter } from "@/hooks/use-item-for-character";
import { t } from "@/i18n/messages";
import { ITEM_TILE_LABELS } from "@/lib/item-options";

type ItemPickerRowProps = {
  item: CatalogItemDtoOutput;
  value: string;
  query: string;
  isWorn: boolean;
  showsType: boolean;
  disabled: boolean;
  onSelect: () => void;
};

export function ItemPickerRow({
  item,
  value,
  query,
  isWorn,
  showsType,
  disabled,
  onSelect,
}: ItemPickerRowProps) {
  const looted = useItemForCharacter(item);
  const rarity = resolveItemRarity(item.rarity);

  const typeLabel =
    showsType && item.type ? ITEM_TILE_LABELS.type[item.type] : undefined;

  return (
    <CommandItem
      value={value}
      disabled={disabled}
      onSelect={onSelect}
      className="min-h-12 gap-3 rounded-lg px-2.5 py-1.5"
    >
      <ItemTile
        item={{
          icon: item.icon,
          name: item.name,
          rarity,
          stat: looted.stat,
          type: item.type,
        }}
        labels={ITEM_TILE_LABELS}
        render={<span className="flex shrink-0" />}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            "truncate font-medium",
            ITEM_RARITY_STYLES[rarity].label,
          )}
        >
          <HighlightedText text={item.name} query={query} />
        </span>
        <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="shrink-0 tabular-nums">
            {t("common.levelShort", { level: looted.lvl })}
          </span>
          {typeLabel ? <span className="truncate">{typeLabel}</span> : null}
          <ItemDamageTypes stat={looted.stat} />
          <ItemEvent stat={looted.stat} isEvent={item.event} />
          <ItemRetired isRetired={item.retired} />
          <ItemLegendaryBonus stat={looted.stat} />
        </span>
      </span>
      {isWorn ? (
        <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          <Check aria-hidden="true" />
          {t("equipment.worn")}
        </span>
      ) : null}
    </CommandItem>
  );
}
