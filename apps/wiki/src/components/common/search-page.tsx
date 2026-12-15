import type { ReactNode } from "react";
import {
  INLINE_SEARCH_INPUT_CLASS,
  InlineSearchField,
} from "@lootlog/ui/components/inline-search-field";
import { FilterToolbar } from "@lootlog/ui/components/filter-toolbar";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { ViewModeToggle } from "@lootlog/ui/components/view-mode-toggle";
import { t } from "@/i18n/messages";
import {
  setItemListViewMode,
  useItemListViewMode,
} from "@/lib/item-list-layout";
import { type ActiveFilter, ActiveFilterChips } from "./active-filter-chips";
import { FiltersAside } from "./filters-aside";
import { FiltersSheet } from "./filters-sheet";

type SearchPageProps = {
  title: string;
  query: {
    value: string;
    onChange: (value: string) => void;
    label: string;
    placeholder: string;
  };
  scope?: ReactNode;
  activeFilters: readonly ActiveFilter[];
  onClearFilters: () => void;
  filters: ReactNode;
  toolbar: ReactNode;
  children: ReactNode;
};

export function SearchPage({
  title,
  query,
  scope,
  activeFilters,
  onClearFilters,
  filters,
  toolbar,
  children,
}: SearchPageProps) {
  const viewMode = useItemListViewMode();
  const filterCount = activeFilters.length;

  return (
    <div className="-mx-4 grid items-start md:-mx-6 md:grid-cols-[auto_minmax(0,1fr)]">
      <FiltersAside count={filterCount}>{filters}</FiltersAside>
      <div className="@container/results min-w-0">
        <h1 className="sr-only">{title}</h1>
        <FilterToolbar
          ariaLabel={title}
          search={
            <InlineSearchField
              clearLabel={t("search.reset")}
              onClear={query.value ? () => query.onChange("") : undefined}
            >
              <input
                type="search"
                value={query.value}
                onChange={(event) => query.onChange(event.target.value)}
                aria-label={query.label}
                placeholder={query.placeholder}
                className={INLINE_SEARCH_INPUT_CLASS}
              />
            </InlineSearchField>
          }
          footer={
            scope || filterCount > 0 ? (
              <div
                className={cn(
                  "flex flex-wrap items-center gap-2 border-b border-sidebar-border py-2",
                  LIST_TILE_INSET_CLASS,
                )}
              >
                {scope ? (
                  <div className="flex min-w-0 max-sm:basis-full">{scope}</div>
                ) : null}
                <ActiveFilterChips
                  filters={activeFilters}
                  onClearAll={onClearFilters}
                />
              </div>
            ) : null
          }
        >
          {toolbar}
          <ViewModeToggle
            value={viewMode}
            onChange={setItemListViewMode}
            listLabel={t("search.listView")}
            gridLabel={t("search.gridView")}
            size="sm"
            className="@max-[56rem]/results:hidden"
          />
          <FiltersSheet count={filterCount}>{filters}</FiltersSheet>
        </FilterToolbar>
        <div className="flex min-w-0 flex-col gap-6 pt-2 pb-6">{children}</div>
      </div>
    </div>
  );
}
