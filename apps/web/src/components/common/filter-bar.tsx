import { FiltersButton } from "@/components/filters/filters-button";
import { FiltersOverlay } from "@/components/filters/filters-overlay";
import { cn } from "cn";
import { useState, type ReactNode } from "react";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { useMediaQuery } from "usehooks-ts";
import { FilterChipList, type FilterChip } from "./filter-chip-list";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { RESULTS_TABLE_MEDIA_QUERY } from "./page-sticky-table-header";
import { FilterToolbar } from "@lootlog/ui/components/filter-toolbar";

type FilterBarProps = {
  ariaLabel?: string;
  search?: ReactNode;
  createAction?: ReactNode;
  toolbarMeta?: ReactNode;
  children?: ReactNode;
  stackedFilters?: ReactNode;
  chips?: FilterChip[];
  activeFilterCount?: number;
  clearFiltersLabel?: string;
  onClearFilters?: () => void;
  chipsPlaceholder?: ReactNode;
};

const EMPTY_CHIPS: FilterChip[] = [];

export const FilterBar = ({
  ariaLabel,
  search,
  createAction,
  toolbarMeta,
  children,
  stackedFilters,
  chips = EMPTY_CHIPS,
  activeFilterCount: activeFilterCountProp,
  clearFiltersLabel,
  onClearFilters,
  chipsPlaceholder,
}: FilterBarProps) => {
  const activeFilterCount = activeFilterCountProp ?? chips.length;
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const isMobile = useIsMobile();
  const isWide = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const usesPanel = stackedFilters !== undefined && !isWide;

  const metaInPanel = usesPanel && !search && !createAction;

  return (
    <>
      <FilterToolbar
        mobileLayout={isMobile}
        createAction={createAction}
        toolbarMeta={metaInPanel ? undefined : toolbarMeta}
        ariaLabel={ariaLabel}
        search={search}
        footer={
          <>
            {clearFiltersLabel !== undefined && onClearFilters && (
              <FilterChipList
                chips={chips}
                clearLabel={clearFiltersLabel}
                onClear={onClearFilters}
                className={cn(
                  "border-sidebar-border bg-transparent",
                  LIST_TILE_INSET_CLASS,
                )}
              />
            )}
            {chipsPlaceholder}
          </>
        }
      >
        {usesPanel ? undefined : children}
      </FilterToolbar>
      {usesPanel && (
        <>
          <FiltersButton
            activeFilterCount={activeFilterCount}
            onOpenFilters={() => setIsPanelOpen(true)}
          />
          <FiltersOverlay
            open={isPanelOpen}
            onOpenChange={setIsPanelOpen}
            title={ariaLabel ?? ""}
            activeFilterCount={activeFilterCount}
            onClear={onClearFilters}
          >
            {metaInPanel && toolbarMeta && (
              <div className="px-4 pt-3">{toolbarMeta}</div>
            )}
            {stackedFilters}
          </FiltersOverlay>
        </>
      )}
    </>
  );
};
