import { LootFilterFields } from "./loot-filter-fields";
import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { cn } from "cn";
import { PanelRightClose, FilterX } from "lucide-react";
import { useEffect, useRef } from "react";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import {
  LOOT_FILTER_CATEGORY_CLASS,
  type LootFiltersState,
} from "./loot-filter-sections";
import { LootFiltersIconTooltip } from "./loot-filters-icon-tooltip";

type LootsFiltersSidebarProps = {
  state: LootFiltersState;
  onCollapse: () => void;
  autoFocus?: boolean;
};

export const LootsFiltersSidebar = ({
  state,
  onCollapse,
  autoFocus = false,
}: LootsFiltersSidebarProps) => {
  const { t } = state;

  const collapseButton = useRef<HTMLButtonElement>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- moves DOM focus to the collapse button when opening the sidebar
  useEffect(() => {
    if (autoFocus) collapseButton.current?.focus();
  }, [autoFocus]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="flex min-h-(--filter-bar-min-height) shrink-0 items-center gap-1 border-b border-sidebar-border pl-4 pr-2">
        <h3 className={cn(LOOT_FILTER_CATEGORY_CLASS, "mr-auto")}>
          {t("loots.filtersPanel.quickFilters.title")}
        </h3>
        <FilterCount count={state.totalActiveFilterCount} />
        {state.hasActiveFilters && (
          <LootFiltersIconTooltip
            label={t("loots.filtersPanel.quickFilters.clearButton")}
            trigger={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("loots.filtersPanel.quickFilters.clearButton")}
                onClick={state.clearFilters}
              >
                <FilterX aria-hidden="true" />
              </Button>
            }
          />
        )}
        <LootFiltersIconTooltip
          label={t("loots.filtersPanel.collapse")}
          trigger={
            <Button
              ref={collapseButton}
              variant="ghost"
              size="icon-sm"
              aria-label={t("loots.filtersPanel.collapse")}
              aria-expanded
              onClick={onCollapse}
              className="text-muted-foreground"
            >
              <PanelRightClose aria-hidden="true" />
            </Button>
          }
        />
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <LootFilterFields state={state} />
      </ScrollArea>
    </div>
  );
};
