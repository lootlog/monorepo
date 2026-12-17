import { Button } from "@lootlog/ui/components/button";
import { QUICK_FILTER_COLORS } from "./quick-filter-colors";
import { cn } from "cn";
import { FilterX, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef } from "react";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import {
  LOOT_FILTER_SECTIONS,
  getLootFilterSectionState,
  type LootFilterSectionKey,
  type LootFiltersState,
} from "./loot-filter-sections";
import { LootFiltersIconTooltip } from "./loot-filters-icon-tooltip";

type LootFiltersRailProps = {
  state: LootFiltersState;
  onOpen: (section?: LootFilterSectionKey) => void;
  isPanelOpen?: boolean;
  autoFocus?: boolean;
};

export const LootFiltersRail = ({
  state,
  onOpen,
  isPanelOpen = false,
  autoFocus = false,
}: LootFiltersRailProps) => {
  const { t, totalActiveFilterCount } = state;
  const openButton = useRef<HTMLButtonElement>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- moves DOM focus to the rail toggle when asked to
  useEffect(() => {
    if (autoFocus) openButton.current?.focus();
  }, [autoFocus]);

  const activeCountLabel =
    totalActiveFilterCount > 0
      ? t("common.filters.activeCount", { count: totalActiveFilterCount })
      : undefined;

  return (
    <div className="flex h-full w-14 flex-col">
      <div className="flex min-h-(--filter-bar-min-height) shrink-0 items-center justify-center">
        <LootFiltersIconTooltip
          label={t("loots.filtersPanel.expand")}
          detail={activeCountLabel}
          trigger={
            <Button
              ref={openButton}
              variant="ghost"
              size="icon"
              aria-label={
                activeCountLabel
                  ? `${t("loots.filtersPanel.expand")}. ${activeCountLabel}`
                  : t("loots.filtersPanel.expand")
              }
              aria-expanded={isPanelOpen}
              onClick={() => onOpen()}
              className="relative shrink-0"
            >
              <SlidersHorizontal aria-hidden="true" />
              <FilterCount
                count={totalActiveFilterCount}
                variant="corner"
                className="ring-sidebar"
              />
            </Button>
          }
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto py-2 [scrollbar-width:none]">
        {LOOT_FILTER_SECTIONS.map(({ key, icon: Icon, titleKey }) => {
          const { count } = getLootFilterSectionState(state, key);
          const title = t(titleKey);

          const detail =
            count > 0 ? t("common.filters.activeCount", { count }) : undefined;

          return (
            <LootFiltersIconTooltip
              key={key}
              label={title}
              detail={detail}
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={detail ? `${title}. ${detail}` : title}
                  onClick={() => onOpen(key)}
                  className={cn(
                    "relative shrink-0",
                    count > 0 ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <Icon aria-hidden="true" />
                  {count > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 right-2 size-1.5 rounded-full bg-primary"
                    />
                  )}
                </Button>
              }
            />
          );
        })}

        {state.allQuickFilters.map((filter, index) => {
          const color = filter.isDefault ? "default" : filter.color;
          const isApplied = state.isQuickFilterApplied(filter.filters);

          const label =
            "category" in filter
              ? `${filter.category}: ${filter.label}`
              : filter.label;

          return (
            <LootFiltersIconTooltip
              key={filter.id}
              label={label}
              detail={
                isApplied
                  ? t("loots.filtersPanel.quickFilters.applied")
                  : undefined
              }
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={label}
                  aria-pressed={isApplied}
                  onClick={() => state.toggleQuickFilter(filter.filters)}
                  className={cn(
                    "shrink-0",
                    index === 0 && "mt-3",
                    QUICK_FILTER_COLORS[color],
                    color !== "default" && "text-primary hover:text-primary",
                    color === "default" && "text-muted-foreground",
                    isApplied &&
                      "bg-primary/15 text-primary ring-1 ring-inset ring-primary hover:bg-primary/20 hover:text-primary",
                  )}
                >
                  <filter.icon aria-hidden="true" />
                </Button>
              }
            />
          );
        })}

        {state.hasActiveFilters && (
          <div className="mt-auto flex flex-col items-center pt-1">
            <LootFiltersIconTooltip
              label={t("loots.filtersPanel.quickFilters.clearButton")}
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("loots.filtersPanel.quickFilters.clearButton")}
                  onClick={state.clearFilters}
                  className="shrink-0 text-muted-foreground"
                >
                  <FilterX aria-hidden="true" />
                </Button>
              }
            />
          </div>
        )}
      </div>
    </div>
  );
};
