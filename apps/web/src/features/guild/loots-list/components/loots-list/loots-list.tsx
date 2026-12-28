import { useLayoutEffect, useRef } from "react";
import { getVirtualListPadding } from "@lootlog/ui/hooks/use-page-scroll";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { LootsListItem } from "@/features/guild/loots-list/components/loots-list/loots-list-item";
import { LootsListSkeleton } from "@/features/guild/loots-list/components/loots-list/loots-list-skeleton";
import { InfiniteListStatusRow } from "@/components/common/infinite-list-status-row";
import {
  LOOTS_GRID_CELL_CLASS,
  LOOTS_GRID_CLASS,
} from "@/features/guild/loots-list/loots-list-layout";
import { cn } from "cn";
import { SharedTooltipProvider } from "@lootlog/ui/components/shared-tooltip-provider";

import { ThemeEmptyStateIcon } from "@/themes/adapters";
import { AnimatePresence } from "framer-motion";
import { EmptyMedia } from "@lootlog/ui/components/empty";
import {
  ScrollArea,
  ScrollAreaContent,
} from "@lootlog/ui/components/scroll-area";
import { AlertCircle, PackageOpen, SearchX } from "lucide-react";

import { useLiveLootList } from "./use-live-loot-list";
import { NewLootsPill } from "./new-loots-pill";
import { LootsListToolbar } from "./loots-list-toolbar";
import { LootListItemStacksProvider } from "./loot-list-item-stacks-provider";
import { RetryButton } from "@/components/common/retry-button";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";

const REFRESHABLE_LIST_CLASS =
  "relative w-full transition-opacity duration-200 motion-reduce:transition-none";

const ARRIVAL_CLASS = "animate-arrival motion-reduce:animate-none";

export const LootsList = () => {
  "use no memo";

  const {
    setScrollElement,
    listRef,
    isEmpty,
    isError,
    isFailed,
    isPending,
    isRefreshing,
    retry,
    viewMode,
    columns,
    rows,
    rowHeight,
    hasNextPage,
    t,
    themedKey,
    resumeReconciliation,
    newLootCount,
    showNewLoots,
    virtualizer,
    virtualItems,
    allLoots,
    arrivedLootIds,
    world,
    hasActiveFilters,
    clearFilters,
    queryIdentity,
  } = useLiveLootList();

  const focusFromQuery = useRef<string | null>(null);
  const firstRow = virtualItems[0]?.index;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- restores keyboard focus after a type filter replaces the virtual list
  useLayoutEffect(() => {
    if (
      focusFromQuery.current === null ||
      focusFromQuery.current === queryIdentity ||
      isPending ||
      isRefreshing
    )
      return;

    if (!isEmpty && !isFailed && firstRow !== 0) return;

    focusFromQuery.current = null;

    if (document.activeElement !== document.body) return;

    const content = listRef.current;

    const target = content?.querySelector<HTMLElement>(
      "[data-loot-type], button, a[href]",
    );

    (target ?? content)?.focus({ preventScroll: true });
  }, [
    queryIdentity,
    firstRow,
    isPending,
    isRefreshing,
    isEmpty,
    isFailed,
    listRef,
  ]);

  const padding = getVirtualListPadding(
    virtualItems,
    virtualizer.getTotalSize(),
    virtualizer.options.scrollMargin,
  );

  const renderEmptyState = () => {
    if (isFailed) {
      return (
        <EmptyState
          fill
          icon={AlertCircle}
          title={t("loots.list.loadError")}
          description={t("loots.list.loadErrorDescription")}
          action={<RetryButton onRetry={retry} />}
        />
      );
    }

    if (hasActiveFilters) {
      return (
        <EmptyState
          fill
          scene="search"
          icon={SearchX}
          title={t("loots.list.noResults")}
          description={t("loots.list.noResultsDescription")}
          action={<ClearFiltersButton onClear={clearFilters} />}
        />
      );
    }

    return (
      <EmptyState
        fill
        scene="loot"
        media={
          <EmptyMedia variant="icon">
            <ThemeEmptyStateIcon icon={PackageOpen} />
          </EmptyMedia>
        }
        title={t(themedKey("loots.list.empty"))}
        description={t("loots.list.emptyDescription")}
      />
    );
  };

  const content = (
    <SharedTooltipProvider>
      <ScrollArea
        id="loots-list"
        data-under-top-bar
        className="min-h-0 flex-1"
        ref={setScrollElement}
        onScroll={resumeReconciliation}
      >
        <LootsListToolbar />
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-[calc(var(--page-sticky-top)+var(--filter-bar-height,0px)+0.5rem)] z-10 flex justify-center md:sticky md:inset-x-auto md:h-0"
        >
          <AnimatePresence initial={false}>
            {newLootCount > 0 && (
              <NewLootsPill count={newLootCount} onShow={showNewLoots} />
            )}
          </AnimatePresence>
        </div>
        <ScrollAreaContent
          ref={listRef}
          tabIndex={-1}
          onClickCapture={(event) => {
            if (
              event.detail === 0 &&
              event.target instanceof Element &&
              event.target.closest("[data-loot-type]")
            ) {
              focusFromQuery.current = queryIdentity;
            }
          }}
          style={{ minWidth: 0, overflowAnchor: "none" }}
        >
          {isFailed || isEmpty ? (
            <div className="p-3">{renderEmptyState()}</div>
          ) : isPending ? (
            <LootsListSkeleton viewMode={viewMode} />
          ) : (
            <>
              <div
                aria-busy={isRefreshing}
                className={cn(
                  REFRESHABLE_LIST_CLASS,
                  isRefreshing && "opacity-60",
                )}
                style={{
                  paddingTop: padding.top,
                  paddingBottom: padding.bottom,
                }}
              >
                {virtualItems.map((row) => (
                  <div
                    key={row.key}
                    data-index={row.index}
                    ref={virtualizer.measureElement}
                    className={cn(
                      "grid",
                      viewMode === "grid" && LOOTS_GRID_CLASS,
                    )}
                    style={{ minHeight: rowHeight }}
                  >
                    {rows[row.index]?.map((loot, column) => (
                      <div
                        key={loot.id}
                        className={cn(
                          viewMode === "grid" && LOOTS_GRID_CELL_CLASS,
                          arrivedLootIds.has(loot.id) && ARRIVAL_CLASS,
                        )}
                      >
                        <LootsListItem
                          loot={loot}
                          position={row.index * columns + column}
                          showWorld={world === null}
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <InfiniteListStatusRow
                hasNextPage={hasNextPage}
                hasError={isError}
                onRetry={retry}
                loadingLabel={t(themedKey("loots.list.loadingMore"))}
                endLabel={t(themedKey("loots.list.end"))}
                errorLabel={t("loots.list.loadError")}
              />
            </>
          )}
        </ScrollAreaContent>
        <div aria-hidden="true" className="h-20 md:hidden" />
      </ScrollArea>
    </SharedTooltipProvider>
  );

  return (
    <LootListItemStacksProvider key={queryIdentity} loots={allLoots}>
      {content}
    </LootListItemStacksProvider>
  );
};
