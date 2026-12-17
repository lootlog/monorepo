import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { cn } from "cn";
import { PanelRightClose, FilterX, Zap } from "lucide-react";
import { LootQuickFilters } from "./loot-quick-filters";
import { LootQuickFilterEditor } from "./loot-quick-filter-editor";
import {
  useState,
  useEffect,
  useRef,
  type ComponentType,
  type ReactNode,
} from "react";
import { LootDirectSearchNotice } from "./loot-direct-search-notice";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import {
  LOOT_FILTER_CATEGORY_CLASS,
  type LootFilterSectionKey,
  type LootFiltersState,
} from "./loot-filter-sections";
import { LootFiltersIconTooltip } from "./loot-filters-icon-tooltip";
import { LootFilterCategories } from "./loot-filter-categories";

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
  const [editingId, setEditingId] = useState<string | null>();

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
      {editingId !== undefined && (
        <LootQuickFilterEditor
          state={state}
          editingId={editingId}
          onClose={() => setEditingId(undefined)}
        />
      )}
      <div className="flex h-full min-h-0 w-full flex-col">
        {Title && <Title className="sr-only">{title}</Title>}

        <div
          className={cn(
            "flex min-h-(--filter-bar-min-height) shrink-0 items-center gap-1 pl-4",
            hasOverlayCloseButton ? "pr-12" : "pr-2",
          )}
        >
          <h3 className={cn(LOOT_FILTER_CATEGORY_CLASS, "mr-auto")}>
            <Zap className="size-4" aria-hidden="true" />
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
          <LootQuickFilters state={state} onEdit={setEditingId} />
          {state.filters.search !== "" && (
            <div className="px-4 pb-4">
              <LootDirectSearchNotice
                term={state.filters.search}
                onClear={() => state.updateFilters({ search: "" })}
              />
            </div>
          )}

          <LootFilterCategories
            fields={state}
            onHeading={(key, node) => {
              if (node) sectionHeadings.current.set(key, node);
              else sectionHeadings.current.delete(key);
            }}
          />
        </ScrollArea>
      </div>
    </>
  );
};
