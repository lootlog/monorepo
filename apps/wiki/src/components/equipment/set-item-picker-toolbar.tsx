import { SlidersHorizontal } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { t } from "@/i18n/messages";
import { RARITY_OPTIONS } from "@/lib/item-options";
import { joinList, splitList } from "@/lib/items-search";
import {
  type SetPickerFilters,
  setPickerFilterCount,
} from "@/lib/set-picker-filters";

type SetItemPickerToolbarProps = {
  filters: SetPickerFilters;
  onFiltersChange: (filters: SetPickerFilters) => void;
  hasFiltersOpen: boolean;
  onFiltersOpenChange: (open: boolean) => void;
  character: string;
};

export function SetItemPickerToolbar({
  filters,
  onFiltersChange,
  hasFiltersOpen,
  onFiltersOpenChange,
  character,
}: SetItemPickerToolbarProps) {
  const filterCount = setPickerFilterCount(filters);

  return (
    <div className="flex flex-col gap-1.5 border-b border-border px-3.5 py-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ToggleGroup
          aria-label={t("filters.rarity")}
          multiple
          variant="outline"
          size="sm"
          spacing={1.5}
          className="flex-wrap"
          value={splitList(filters.rarities)}
          onValueChange={(rarities) =>
            onFiltersChange({ ...filters, rarities: joinList(rarities) })
          }
        >
          {RARITY_OPTIONS.map((rarity) => (
            <ToggleGroupItem key={rarity} value={rarity}>
              {t(`itemRarity.${rarity}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button
          type="button"
          size="sm"
          variant={hasFiltersOpen || filterCount > 0 ? "secondary" : "outline"}
          aria-expanded={hasFiltersOpen}
          className="ml-auto"
          onClick={() => onFiltersOpenChange(!hasFiltersOpen)}
        >
          <SlidersHorizontal aria-hidden="true" />
          {t("filters.title")}
          {filterCount > 0 ? (
            <span className="tabular-nums">{filterCount}</span>
          ) : null}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{character}</p>
    </div>
  );
}
