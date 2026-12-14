import { Button } from "@lootlog/ui/components/button";
import { FilterChipButton } from "@lootlog/ui/components/filter-chip-button";
import { t } from "@/i18n/messages";

export type ActiveFilter = {
  key: string;
  label: string;
  onRemove: () => void;
};

type ActiveFilterChipsProps = {
  filters: readonly ActiveFilter[];
  onClearAll: () => void;
};

export function ActiveFilterChips({
  filters,
  onClearAll,
}: ActiveFilterChipsProps) {
  if (filters.length === 0) return null;

  return (
    <>
      <div className="flex min-w-0 grow basis-40 flex-wrap items-center gap-2">
        {filters.map((filter) => (
          <FilterChipButton
            key={filter.key}
            removeLabel={t("filters.remove", { filter: filter.label })}
            onRemove={filter.onRemove}
          >
            {filter.label}
          </FilterChipButton>
        ))}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="ml-auto shrink-0"
        onClick={onClearAll}
      >
        {t("filters.clearAll")}
      </Button>
    </>
  );
}
