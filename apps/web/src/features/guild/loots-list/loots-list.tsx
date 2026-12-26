import {
  LOOT_FILTER_CATEGORY_CLASS,
  lootFilterPanelWidth,
} from "./components/loots-filters/loot-filter-sections";
import { LootsList } from "@/features/guild/loots-list/components/loots-list/loots-list";
import { LootsFiltersSidebar } from "@/features/guild/loots-list/components/loots-filters/loots-filters-sidebar";
import { LootFiltersRail } from "@/features/guild/loots-list/components/loots-filters/loot-filters-rail";
import { useLootFiltersSidebar } from "@/features/guild/loots-list/components/loots-filters/use-loot-filters-sidebar";
import { useLootsFilters } from "@/hooks/use-loots-filters";
import { FiltersButton } from "@/components/filters/filters-button";
import { useState } from "react";
import { GuildWorldHeaderSwitcher } from "@/components/layout/guild-world-header-switcher";
import { FiltersOverlay } from "@/components/filters/filters-overlay";
import { LootFilterFields } from "./components/loots-filters/loot-filter-fields";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { useMediaQuery } from "usehooks-ts";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { cn } from "cn";
import { LootDetailsDialog } from "@/features/guild/loots-list/components/loots-list/loot-details-dialog";
import { useTranslation } from "react-i18next";
import { LOOTS_FILTERS_OPEN_KEY } from "./loots-list-layout";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { Schema } from "effect";

export const LootsListPage: React.FC = () => {
  const { t } = useTranslation();
  const { setFilters } = useLootsFilters();
  const filtersState = useLootFiltersSidebar();

  const [isFiltersOpen, setIsFiltersOpen] = useLocalStorage(
    LOOTS_FILTERS_OPEN_KEY,
    true,
    Schema.Boolean,
  );

  const [isOverlayOpen, setIsOverlayOpen] = useState(false);

  const [focusHandoff, setFocusHandoff] = useState<"panel" | "rail">();
  const isMobile = useIsMobile();
  const usesOverlayFilters = !useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const isPanelDocked = !usesOverlayFilters && isFiltersOpen;

  const filtersLayout = isMobile
    ? "drawer"
    : usesOverlayFilters
      ? "sheet"
      : "docked";

  const [renderedFiltersLayout, setRenderedFiltersLayout] =
    useState(filtersLayout);

  if (renderedFiltersLayout !== filtersLayout) {
    setRenderedFiltersLayout(filtersLayout);
    setIsOverlayOpen(false);
    setFocusHandoff(undefined);
  }

  const openFilters = () => {
    if (usesOverlayFilters) {
      setIsOverlayOpen(true);

      return;
    }

    setFocusHandoff("panel");
    setIsFiltersOpen(true);
  };

  const collapseFilters = () => {
    setFocusHandoff("rail");
    setIsFiltersOpen(false);
  };

  return (
    <>
      {usesOverlayFilters && (
        <FiltersOverlay
          open={isOverlayOpen}
          onOpenChange={setIsOverlayOpen}
          title={t("loots.filtersPanel.title")}
          activeFilterCount={filtersState.totalActiveFilterCount}
          onClear={filtersState.clearFilters}
        >
          <h3 className={cn(LOOT_FILTER_CATEGORY_CLASS, "px-4 pt-3")}>
            {t("loots.filtersPanel.quickFilters.title")}
          </h3>
          <LootFilterFields state={filtersState} />
        </FiltersOverlay>
      )}

      <h1 className="sr-only">{t("common.breadcrumbs.lootsList")}</h1>
      <GuildWorldHeaderSwitcher />

      <div className="flex h-full w-full overflow-x-clip md:overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col overflow-x-clip md:overflow-hidden">
          <LootsList />
        </div>

        {!isMobile && (
          <aside
            data-top-bar-inset
            aria-label={t("loots.filtersPanel.title")}
            className={cn(
              "flex h-full shrink-0 overflow-hidden border-l border-sidebar-border bg-sidebar",
              lootFilterPanelWidth(isPanelDocked),
            )}
          >
            {isPanelDocked ? (
              <div className="h-full w-[340px] shrink-0">
                <LootsFiltersSidebar
                  state={filtersState}
                  onCollapse={collapseFilters}
                  autoFocus={focusHandoff === "panel"}
                />
              </div>
            ) : (
              <LootFiltersRail
                state={filtersState}
                onOpen={openFilters}
                isPanelOpen={isOverlayOpen}
                autoFocus={focusHandoff === "rail"}
              />
            )}
          </aside>
        )}
      </div>

      {isMobile && (
        <FiltersButton
          activeFilterCount={filtersState.totalActiveFilterCount}
          onOpenFilters={openFilters}
        />
      )}

      <LootDetailsDialog
        onShowPlayerLoots={(playerName) =>
          setFilters({ players: [playerName] })
        }
      />
    </>
  );
};
