import { Button } from "@lootlog/ui/components/button";
import { ItemImage } from "@lootlog/ui/components/item-image";
import { Label } from "@lootlog/ui/components/label";
import {
  DisplayItemRarity,
  resolveItemRarity,
} from "@lootlog/domain/item-rarity";
import { cn } from "cn";
import { Package, X } from "lucide-react";
import {
  SearchCombobox,
  type SearchComboboxOption,
} from "@/components/filters/search-combobox";
import {
  LOOT_RARITY_PILL_CLASS,
  LOOT_RARITY_TEXT_CLASS,
} from "@lootlog/ui/lib/item-rarity-colors";
import { FilterPills } from "@lootlog/ui/components/filter-pills";
import { LootLevelRangeFilter } from "./loot-level-range-filter";
import {
  ITEM_SEARCH_MINIMUM_LENGTH,
  type useLootFilterFields,
} from "./use-loot-filter-fields";

type Props = Pick<
  ReturnType<typeof useLootFilterFields>,
  | "t"
  | "rarityOptions"
  | "filters"
  | "updateFilters"
  | "professionOptions"
  | "itemHits"
  | "itemsSearchValue"
  | "setItemsSearchValue"
  | "isItemsSearching"
  | "itemsSearchError"
  | "hidItem"
  | "levelRanges"
>;

export const LootItemFilters = ({
  t,
  rarityOptions,
  filters,
  updateFilters,
  professionOptions,
  itemHits,
  itemsSearchValue,
  setItemsSearchValue,
  isItemsSearching,
  itemsSearchError,
  hidItem,
  levelRanges,
}: Props) => {
  const itemOptions: SearchComboboxOption[] = itemHits.map((item) => ({
    value: item.name,
    label: item.name,
    description: item.rarity ? (
      <span
        className={cn(
          "font-semibold",
          LOOT_RARITY_TEXT_CLASS[resolveItemRarity(item.rarity)],
        )}
      >
        {t(`itemRarity.${item.rarity}`, { defaultValue: item.rarity })}
      </span>
    ) : undefined,
    meta:
      item.lvl > 0
        ? t("loots.searchCommand.level", { level: item.lvl })
        : undefined,
    icon: (
      <ItemImage icon={item.icon} rarity={resolveItemRarity(item.rarity)} />
    ),
  }));

  return (
    <>
      <SearchCombobox
        promptIcon={Package}
        options={itemOptions}
        selected={filters.itemNames}
        onSelectedChange={(values) => updateFilters({ itemNames: values })}
        searchValue={itemsSearchValue}
        onSearchChange={setItemsSearchValue}
        placeholder={t("loots.filtersPanel.itemSection.itemsPlaceholder")}
        searchPlaceholder={t(
          "loots.filtersPanel.itemSection.itemsSearchPlaceholder",
        )}
        loading={isItemsSearching}
        errorMessage={
          itemsSearchError ? t("common.searchUnavailable") : undefined
        }
        minimumSearchLength={ITEM_SEARCH_MINIMUM_LENGTH}
      />

      <FilterPills
        label={t("loots.filtersPanel.itemSection.raritiesLabel")}
        layout="three-columns"
        options={rarityOptions.map((rarity) => ({
          ...rarity,
          className: LOOT_RARITY_PILL_CLASS[resolveItemRarity(rarity.value)],
        }))}
        value={filters.rarities}
        onValueChange={(rarities) => updateFilters({ rarities })}
      />

      <FilterPills
        label={t("loots.filtersPanel.itemSection.professionsLabel")}
        layout="three-columns"
        options={professionOptions}
        value={filters.professions}
        onValueChange={(professions) => updateFilters({ professions })}
      />

      {filters.hid && (
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">
            {t("loots.filtersPanel.itemSection.filteredItemLabel")}
          </Label>
          <div className="flex items-center gap-2 rounded-lg bg-foreground/5 p-2">
            {hidItem && (
              <ItemImage
                icon={hidItem.icon}
                rarity={hidItem.rarity ?? DisplayItemRarity.COMMON}
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {hidItem?.name ?? `#${filters.hid}`}
              </p>
              {hidItem && (
                <p className="text-xs text-muted-foreground">
                  {t("loots.filtersPanel.common.levelValue", {
                    level: hidItem.lvl,
                  })}
                </p>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              aria-label={t("common.removeOption", {
                label: hidItem?.name ?? `#${filters.hid}`,
              })}
              onClick={() => updateFilters({ hid: "" })}
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      <LootLevelRangeFilter
        debounceMs={levelRanges.debounceMs}
        min={levelRanges.item.min}
        max={levelRanges.item.max}
        onChange={({ min, max }) =>
          updateFilters({
            ...(min !== undefined && { itemLevelMin: min }),
            ...(max !== undefined && { itemLevelMax: max }),
          })
        }
      />
    </>
  );
};
