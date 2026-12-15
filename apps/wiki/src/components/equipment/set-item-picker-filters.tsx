import { cn } from "cn";
import { Button } from "@lootlog/ui/components/button";
import { ItemsFilterPanel } from "@/components/items/items-filter-panel";
import { t } from "@/i18n/messages";
import type { ItemsSearch } from "@/lib/items-search";
import {
  EMPTY_SET_PICKER_FILTERS,
  type SetPickerFilters,
  setPickerFilterCount,
  withSetPickerFilters,
} from "@/lib/set-picker-filters";

type SetItemPickerFiltersProps = {
  search: ItemsSearch;
  filters: SetPickerFilters;
  onFiltersChange: (filters: SetPickerFilters) => void;
  onClose: () => void;
  className?: string;
};

export function SetItemPickerFilters({
  search,
  filters,
  onFiltersChange,
  onClose,
  className,
}: SetItemPickerFiltersProps) {
  return (
    <aside
      aria-label={t("filters.title")}
      className={cn(
        "flex max-h-[min(60dvh,30rem)] w-full shrink-0 flex-col md:w-64 md:border-r md:border-border",
        className,
      )}
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ItemsFilterPanel
          isForSlot
          hasCreatorItems={false}
          search={search}
          onChange={(change) =>
            onFiltersChange(withSetPickerFilters(filters, change))
          }
        />
      </div>
      <div className="flex items-center gap-2 border-t border-border p-1.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={setPickerFilterCount(filters) === 0}
          onClick={() =>
            onFiltersChange({
              ...EMPTY_SET_PICKER_FILTERS,
              rarities: filters.rarities,
            })
          }
        >
          {t("filters.clear")}
        </Button>
        <Button
          type="button"
          size="sm"
          className="ml-auto md:hidden"
          onClick={onClose}
        >
          {t("filters.showResults")}
        </Button>
      </div>
    </aside>
  );
}
