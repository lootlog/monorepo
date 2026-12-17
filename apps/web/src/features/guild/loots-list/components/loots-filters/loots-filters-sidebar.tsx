import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { cn } from "cn";
import {
  PanelRightClose,
  Bookmark,
  BookmarkPlus,
  FilterX,
  Zap,
} from "lucide-react";
import { QuickFilterPills } from "@lootlog/ui/components/quick-filter-pills";
import { SaveFilterDialog } from "@lootlog/ui/components/save-filter-dialog";
import { useEffect, useRef, type ComponentType, type ReactNode } from "react";
import { LootDirectSearchNotice } from "./loot-direct-search-notice";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import {
  LOOT_FILTER_SECTIONS,
  getLootFilterSectionState,
  type LootFilterSectionKey,
  type LootFiltersState,
} from "./loot-filter-sections";
import { LootFiltersIconTooltip } from "./loot-filters-icon-tooltip";
import { LootItemFilters } from "./loot-item-filters";
import { LootNpcFilters } from "./loot-npc-filters";
import { LootPlayerFilters } from "./loot-player-filters";
import { SIDEBAR_CATEGORY_CLASS } from "@/components/layout/sidebar-nav/sidebar-category";

const CATEGORY_CLASS = cn(
  SIDEBAR_CATEGORY_CLASS,
  "flex items-center gap-2 text-foreground/90",
);

type LootsFiltersSidebarProps = {
  state: LootFiltersState;
  onCollapse?: () => void;
  hasOverlayCloseButton?: boolean;
  titleAs?: ComponentType<{ className?: string; children: ReactNode }>;
  initialSection?: LootFilterSectionKey;
  autoFocus?: boolean;
};

export const LootsFiltersSidebar = ({
  state,
  onCollapse,
  hasOverlayCloseButton = false,
  titleAs: Title,
  initialSection,
  autoFocus = false,
}: LootsFiltersSidebarProps) => {
  const { t } = state;

  const sectionHeadings = useRef(
    new Map<LootFilterSectionKey, HTMLHeadingElement>(),
  );

  const collapseButton = useRef<HTMLButtonElement>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- moves DOM focus and scroll to the requested filter section
  useEffect(() => {
    if (initialSection) {
      const heading = sectionHeadings.current.get(initialSection);

      heading?.scrollIntoView({ block: "start" });
      heading?.focus({ preventScroll: true });

      return;
    }

    if (autoFocus) collapseButton.current?.focus();
  }, [initialSection, autoFocus]);

  const title = t("loots.filtersPanel.title");

  return (
    <>
      <SaveFilterDialog
        open={state.isDialogOpen}
        onOpenChange={state.setIsDialogOpen}
        labels={{
          title: t("loots.filtersPanel.saveDialog.title"),
          name: t("loots.filtersPanel.saveDialog.nameLabel"),
          namePlaceholder: t("loots.filtersPanel.saveDialog.namePlaceholder"),
          cancel: t("loots.filtersPanel.saveDialog.cancel"),
          save: t("loots.filtersPanel.saveDialog.save"),
        }}
        onSave={state.handleSaveFilter}
      />

      <div className="flex h-full min-h-0 w-full flex-col">
        {Title && <Title className="sr-only">{title}</Title>}

        <div
          className={cn(
            "flex min-h-(--filter-bar-min-height) shrink-0 items-center gap-1 pl-4",
            hasOverlayCloseButton ? "pr-12" : "pr-2",
          )}
        >
          <h3 className={cn(CATEGORY_CLASS, "mr-auto")}>
            <Zap className="size-4" aria-hidden="true" />
            {t("loots.filtersPanel.quickFilters.title")}
          </h3>
          <FilterCount count={state.totalActiveFilterCount} />
          {state.canSaveCurrentFilter && (
            <LootFiltersIconTooltip
              label={t("loots.filtersPanel.quickFilters.saveButton")}
              trigger={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("loots.filtersPanel.quickFilters.saveButton")}
                  onClick={() => state.setIsDialogOpen(true)}
                >
                  <BookmarkPlus aria-hidden="true" />
                </Button>
              }
            />
          )}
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
          {onCollapse && (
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
          )}
        </div>
        <ScrollArea className="min-h-0 flex-1">
          <QuickFilterPills
            removeLabel={(label) =>
              t("loots.filtersPanel.quickFilters.remove", { label })
            }
            filters={state.allQuickFilters.map((filter) => ({
              id: filter.id,
              icon: "icon" in filter ? filter.icon : Bookmark,
              label: filter.label,
              isApplied: state.isQuickFilterApplied(filter.filters),
              onToggle: () => state.toggleQuickFilter(filter.filters),
              onRemove:
                "category" in filter
                  ? undefined
                  : () => state.handleRemoveCustomFilter(filter.id),
            }))}
          />
          {state.filters.search !== "" && (
            <div className="px-4 pb-4">
              <LootDirectSearchNotice
                term={state.filters.search}
                onClear={() => state.updateFilters({ search: "" })}
              />
            </div>
          )}

          {LOOT_FILTER_SECTIONS.map(({ key, titleKey, icon: Icon }) => {
            const { count, clear } = getLootFilterSectionState(state, key);

            return (
              <section key={key} aria-label={t(titleKey)}>
                <div className="flex min-h-9 items-center gap-2 pl-4 pr-2">
                  <h3
                    className={cn(
                      CATEGORY_CLASS,
                      "scroll-mt-3 rounded-sm focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                    tabIndex={-1}
                    ref={(node) => {
                      if (node) sectionHeadings.current.set(key, node);
                      else sectionHeadings.current.delete(key);
                    }}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {t(titleKey)}
                  </h3>
                  <FilterCount count={count} />
                  {count > 0 && (
                    <Button
                      variant="ghost"
                      size="xs"
                      className="ml-auto text-muted-foreground"
                      aria-label={t("loots.filtersPanel.clearSection", {
                        section: t(titleKey),
                      })}
                      onClick={clear}
                    >
                      {t("loots.filtersPanel.clear")}
                    </Button>
                  )}
                </div>
                <div className="space-y-3 px-4 pt-1 pb-4">
                  {key === "npc" && <LootNpcFilters {...state} />}
                  {key === "item" && <LootItemFilters {...state} />}
                  {key === "player" && <LootPlayerFilters {...state} />}
                </div>
              </section>
            );
          })}
        </ScrollArea>
      </div>
    </>
  );
};
