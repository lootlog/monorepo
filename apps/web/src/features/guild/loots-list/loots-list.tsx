import { LootsList } from "@/features/guild/loots-list/components/loots-list/loots-list";
import { LootsFiltersSidebar } from "@/features/guild/loots-list/components/loots-filters/loots-filters-sidebar";
import { LootFiltersRail } from "@/features/guild/loots-list/components/loots-filters/loot-filters-rail";
import type { LootFilterSectionKey } from "@/features/guild/loots-list/components/loots-filters/loot-filter-sections";
import { useLootFiltersSidebar } from "@/features/guild/loots-list/components/loots-filters/use-loot-filters-sidebar";
import { useLootsFilters } from "@/hooks/use-loots-filters";
import { FiltersButton } from "@/components/filters/filters-button";
import { useState } from "react";
import { GuildWorldHeaderSwitcher } from "@/components/layout/guild-world-header-switcher";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from "@lootlog/ui/components/drawer";
import { Sheet, SheetContent, SheetTitle } from "@lootlog/ui/components/sheet";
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

  const [requestedSection, setRequestedSection] =
    useState<LootFilterSectionKey>();

  const [focusHandoff, setFocusHandoff] = useState<"panel" | "rail">();
  const isMobile = useIsMobile();
  const usesOverlayFilters = !useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const usesSideSheet = usesOverlayFilters && !isMobile;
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

  const openFilters = (section?: LootFilterSectionKey) => {
    setRequestedSection(section);

    if (usesOverlayFilters) {
      setIsOverlayOpen(true);

      return;
    }

    setFocusHandoff("panel");
    setIsFiltersOpen(true);
  };

  const collapseFilters = () => {
    setRequestedSection(undefined);
    setFocusHandoff("rail");
    setIsFiltersOpen(false);
  };

  return (
    <>
      {isMobile && (
        <Drawer open={isOverlayOpen} onOpenChange={setIsOverlayOpen}>
          <DrawerContent className="flex h-[92dvh] max-h-[92dvh] flex-col overflow-hidden bg-sidebar p-0">
            <LootsFiltersSidebar state={filtersState} titleAs={DrawerTitle} />
          </DrawerContent>
        </Drawer>
      )}

      {usesSideSheet && (
        <Sheet open={isOverlayOpen} onOpenChange={setIsOverlayOpen}>
          <SheetContent
            closeLabel={t("common.close")}
            className="w-[min(400px,calc(100vw-12px))] gap-0 border-sidebar-border bg-sidebar p-0 sm:max-w-[400px]"
          >
            <LootsFiltersSidebar
              state={filtersState}
              titleAs={SheetTitle}
              hasOverlayCloseButton
              initialSection={requestedSection}
            />
          </SheetContent>
        </Sheet>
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
              "flex h-full shrink-0 overflow-hidden border-l border-sidebar-border bg-sidebar transition-[width] duration-300 ease-emphasized motion-reduce:transition-none",
              isPanelDocked ? "w-[340px]" : "w-14",
            )}
          >
            {isPanelDocked ? (
              <div className="h-full w-[340px] shrink-0">
                <LootsFiltersSidebar
                  state={filtersState}
                  onCollapse={collapseFilters}
                  initialSection={requestedSection}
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
          onOpenFilters={() => openFilters()}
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
