import type { ReactNode } from "react";
import {
  INLINE_SEARCH_INPUT_CLASS,
  InlineSearchField,
} from "@lootlog/ui/components/inline-search-field";
import { FilterToolbar } from "@lootlog/ui/components/filter-toolbar";
import { ViewModeToggle } from "@lootlog/ui/components/view-mode-toggle";
import { t } from "@/i18n/messages";
import {
  setItemListViewMode,
  useItemListViewMode,
} from "@/lib/item-list-layout";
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
  filterCount: number;
  filters: ReactNode;
  toolbar: ReactNode;
  children: ReactNode;
};

export function SearchPage({
  title,
  query,
  filterCount,
  filters,
  toolbar,
  children,
}: SearchPageProps) {
  const viewMode = useItemListViewMode();

  return (
    <div className="-mx-4 grid items-start md:-mx-6 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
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
        >
          {toolbar}
          <ViewModeToggle
            value={viewMode}
            onChange={setItemListViewMode}
            listLabel={t("search.listView")}
            gridLabel={t("search.gridView")}
            size="sm"
            className="max-md:hidden"
          />
          <FiltersSheet count={filterCount}>{filters}</FiltersSheet>
        </FilterToolbar>
        <div className="flex min-w-0 flex-col gap-4 py-6">{children}</div>
      </div>
      <FiltersAside count={filterCount}>{filters}</FiltersAside>
    </div>
  );
}
