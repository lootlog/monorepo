import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { cn } from "cn";
import { PanelRightClose, SlidersHorizontal, Zap } from "lucide-react";
import { QuickFilters } from "@lootlog/ui/components/quick-filters";
import { SaveFilterDialog } from "@lootlog/ui/components/save-filter-dialog";
import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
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
import { FilterSection } from "@lootlog/ui/components/filter-section";

type LootsFiltersSidebarProps = {
  state: LootFiltersState;
  onCollapse?: () => void;
  hasOverlayCloseButton?: boolean;
  titleAs?: ComponentType<{ className?: string; children: ReactNode }>;
  initialSection?: LootFilterSectionKey;
  autoFocus?: boolean;
};

const ALL_SECTIONS_OPEN: Record<LootFilterSectionKey, boolean> = {
  npc: true,
  item: true,
  player: true,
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
  const [openSections, setOpenSections] = useState(ALL_SECTIONS_OPEN);

  const sectionTriggers = useRef(
    new Map<LootFilterSectionKey, HTMLButtonElement>(),
  );

  const collapseButton = useRef<HTMLButtonElement>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- moves DOM focus and scroll to the requested filter section
  useEffect(() => {
    if (initialSection) {
      const trigger = sectionTriggers.current.get(initialSection);

      trigger?.scrollIntoView({ block: "start" });
      trigger?.focus({ preventScroll: true });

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
        <div
          className={cn(
            "flex shrink-0 items-center gap-2 border-b border-sidebar-border pl-4",
            Title ? "box-content h-12" : "min-h-(--filter-bar-min-height)",
            hasOverlayCloseButton ? "pr-12" : "pr-2",
          )}
        >
          <SlidersHorizontal
            aria-hidden="true"
            className="size-4 shrink-0 text-primary"
          />
          {Title ? (
            <Title className="text-sm font-semibold">{title}</Title>
          ) : (
            <h2 className="text-sm font-semibold">{title}</h2>
          )}
          <FilterCount count={state.totalActiveFilterCount} />
          <div className="ml-auto flex items-center gap-1">
            {state.hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                aria-label={t("loots.filtersPanel.quickFilters.clearButton")}
                onClick={state.clearFilters}
              >
                {t("loots.filtersPanel.clear")}
              </Button>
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
        </div>

        <ScrollArea className="min-h-0 flex-1">
          <QuickFilters
            icon={Zap}
            title={t("loots.filtersPanel.quickFilters.title")}
            saveLabel={t("loots.filtersPanel.quickFilters.saveButton")}
            removeLabel={(label) =>
              t("loots.filtersPanel.quickFilters.remove", { label })
            }
            onSave={
              state.canSaveCurrentFilter
                ? () => state.setIsDialogOpen(true)
                : undefined
            }
            filters={state.allQuickFilters.map((filter) => ({
              id: filter.id,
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
            <div className="border-b border-sidebar-border p-4">
              <LootDirectSearchNotice
                term={state.filters.search}
                onClear={() => state.updateFilters({ search: "" })}
              />
            </div>
          )}

          {LOOT_FILTER_SECTIONS.map(({ key, icon, titleKey }) => {
            const { count, clear } = getLootFilterSectionState(state, key);

            return (
              <FilterSection
                key={key}
                icon={icon}
                title={t(titleKey)}
                count={count}
                clearLabel={t("loots.filtersPanel.clear")}
                clearSectionLabel={t("loots.filtersPanel.clearSection", {
                  section: t(titleKey),
                })}
                open={openSections[key]}
                onOpenChange={(open) =>
                  setOpenSections((current) => ({ ...current, [key]: open }))
                }
                onClear={clear}
                triggerRef={(node) => {
                  if (node) sectionTriggers.current.set(key, node);
                  else sectionTriggers.current.delete(key);
                }}
              >
                {key === "npc" && <LootNpcFilters {...state} />}
                {key === "item" && <LootItemFilters {...state} />}
                {key === "player" && <LootPlayerFilters {...state} />}
              </FilterSection>
            );
          })}
        </ScrollArea>
      </div>
    </>
  );
};
