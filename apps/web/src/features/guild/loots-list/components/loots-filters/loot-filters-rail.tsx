import { QuickFilterActions } from "./quick-filter-actions";
import { LootQuickFilterEditor } from "./loot-quick-filter-editor";
import { Popover, PopoverContent } from "@lootlog/ui/components/popover";
import { LootFilterCategories } from "./loot-filter-categories";
import { Button } from "@lootlog/ui/components/button";
import { LootRailAction } from "./loot-rail-action";
import { FilterX, Plus, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import {
  LOOT_FILTER_SECTIONS,
  getLootFilterSectionState,
  type LootFiltersState,
} from "./loot-filter-sections";
import { LootFiltersIconTooltip } from "./loot-filters-icon-tooltip";

type LootFiltersRailProps = {
  state: LootFiltersState;
  onOpen: () => void;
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
  const [creating, setCreating] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);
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
    <div className="flex h-full w-full flex-col">
      <div className="flex min-h-(--filter-bar-min-height) shrink-0 items-center justify-center border-b border-sidebar-border">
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
              onClick={onOpen}
              className="w-full gap-1 px-1 text-xs text-primary focus-ring-inset"
            >
              {totalActiveFilterCount === 0 && (
                <SlidersHorizontal aria-hidden="true" />
              )}
              {t("loots.filtersPanel.title")}
              <FilterCount count={totalActiveFilterCount} />
            </Button>
          }
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-1.5 [scrollbar-width:thin]">
        {LOOT_FILTER_SECTIONS.map(({ key, icon: Icon, titleKey }) => {
          const { count } = getLootFilterSectionState(state, key);
          const title = t(titleKey);

          const detail =
            count > 0 ? t("common.filters.activeCount", { count }) : undefined;

          return (
            <Popover key={key}>
              <LootRailAction
                icon={Icon}
                label={title}
                detail={detail}
                count={count}
              />
              <PopoverContent
                side="left"
                align="start"
                sideOffset={10}
                aria-label={title}
                className="w-[340px] max-h-(--available-height) overflow-y-auto overscroll-contain p-0 motion-reduce:animate-none"
              >
                <LootFilterCategories fields={state} section={key} />
              </PopoverContent>
            </Popover>
          );
        })}

        <div
          role="group"
          aria-label={t("loots.filtersPanel.quickFilters.title")}
          className="mt-1 flex flex-col gap-1 border-t border-sidebar-border pt-3"
        >
          {state.allQuickFilters.map((filter, index) => {
            const isApplied = state.isQuickFilterApplied(filter.filters);

            return (
              <QuickFilterActions
                key={filter.id}
                rail
                state={state}
                index={index}
                isApplied={isApplied}
                afterRemoval={createButton}
              >
                <LootRailAction
                  icon={filter.icon}
                  label={filter.label}
                  name={
                    "category" in filter
                      ? `${filter.category}: ${filter.label}`
                      : filter.label
                  }
                  color={filter.isDefault ? "default" : filter.color}
                  applied={isApplied}
                  detail={
                    isApplied
                      ? t("loots.filtersPanel.quickFilters.applied")
                      : undefined
                  }
                  onClick={() => state.toggleQuickFilter(filter.filters)}
                />
              </QuickFilterActions>
            );
          })}
          <LootRailAction
            ref={createButton}
            icon={Plus}
            label={t("loots.filtersPanel.quickFilters.create")}
            onClick={() => setCreating(true)}
          />
          {creating && (
            <LootQuickFilterEditor
              state={state}
              editingId={null}
              finalFocus={createButton}
              onClose={() => setCreating(false)}
            />
          )}
        </div>

        {state.hasActiveFilters && (
          <LootRailAction
            icon={FilterX}
            label={t("loots.filtersPanel.clear")}
            name={t("loots.filtersPanel.quickFilters.clearButton")}
            onClick={() => {
              state.clearFilters();
              openButton.current?.focus();
            }}
          />
        )}
      </div>
    </div>
  );
};
