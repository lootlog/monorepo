import { LootQuickFilters } from "./loot-quick-filters";
import { LootDirectSearchNotice } from "./loot-direct-search-notice";
import { LootFilterCategories } from "./loot-filter-categories";
import type { LootFiltersState } from "./loot-filter-sections";

export function LootFilterFields({ state }: { state: LootFiltersState }) {
  return (
    <>
      <LootQuickFilters state={state} />
      {state.filters.search !== "" && (
        <div className="px-4 pb-4">
          <LootDirectSearchNotice
            term={state.filters.search}
            onClear={() => state.updateFilters({ search: "" })}
          />
        </div>
      )}

      <LootFilterCategories fields={state} />
    </>
  );
}
