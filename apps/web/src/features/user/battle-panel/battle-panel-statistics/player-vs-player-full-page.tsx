import {
  FILTERED_TABLE_HEADER_CLASS,
  RESULTS_TABLE_MEDIA_QUERY,
} from "@/components/common/page-sticky-table-header";
import { useMediaQuery } from "usehooks-ts";
import { DetailPage } from "@/components/common/detail-page";
import { TableRowsSkeleton } from "@/components/ui/table-rows-skeleton";
import { TanStackTableBody } from "@/components/ui/tanstack-table-body";
import { TanStackTableHeader } from "@/components/ui/tanstack-table-header";
import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { BattlePanelPaginationFooter } from "@/features/user/battle-panel/components/battle-panel-pagination-footer";
import { BattlePanelPvpBattleCard } from "@/features/user/battle-panel/components/battle-panel-pvp-battle-card";
import { BattlePanelPvpBattleCardSkeleton } from "@/features/user/battle-panel/components/battle-panel-pvp-battle-card-skeleton";
import { ResultsSurface } from "@/components/common/results-surface";
import { Table } from "@lootlog/ui/components/table";
import { AlertCircle, SearchX, Swords } from "lucide-react";
import { usePlayerVsPlayerPage } from "./use-player-vs-player-page";
import { StatisticsFilterToolbar } from "./components/statistics-filter-toolbar";
import { StatisticsStackedFilters } from "./components/statistics-stacked-filters";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { RetryButton } from "@/components/common/retry-button";
import { TableRowLinkCell } from "@/components/common/table-row-link-cell";

export function PlayerVsPlayerFullPage() {
  const {
    t,
    period,
    handlePeriodChange,
    minLevel,
    maxLevel,
    handleMinLevelChange,
    handleMaxLevelChange,
    data,
    handlePreviousPage,
    handleNextPage,
    pageIndex,
    pageSize,
    totalCount,
    visibleCount,
    isLoading,
    isError,
    isFetching,
    refetch,
    getBattleLink,
    table,
    myCharacter,
    opponentName,
    activeFilterChips,
    handleClearFilters,
  } = usePlayerVsPlayerPage();

  const filterProps = {
    period,
    onPeriodChange: handlePeriodChange,
    minLevel,
    maxLevel,
    onMinLevelChange: handleMinLevelChange,
    onMaxLevelChange: handleMaxLevelChange,
  };

  const paginationFooter = (
    <BattlePanelPaginationFooter
      hasPrev={Boolean(data?.pagination?.hasPrev)}
      hasNext={Boolean(data?.pagination?.hasNext)}
      label={(range) => t("battlePanel.list.showingBattles", range)}
      onPreviousPage={handlePreviousPage}
      onNextPage={handleNextPage}
      pageIndex={pageIndex}
      pageSize={pageSize}
      totalCount={totalCount}
      visibleCount={visibleCount}
    />
  );

  const usesTable = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);

  const renderResults = () => {
    if (isLoading) {
      return (
        <TableRowsSkeleton
          rows={pageSize}
          withHeader
          rowContent="text"
          mobileList={
            <CardListSkeleton card={<BattlePanelPvpBattleCardSkeleton />} />
          }
        />
      );
    }

    if (isError) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            icon={AlertCircle}
            title={t("battlePanel.statistics.empty.errorTitle")}
            description={t("common.routeErrors.status.failed.description")}
            action={
              <RetryButton onRetry={() => refetch()} isRetrying={isFetching} />
            }
          />
        </div>
      );
    }

    if (!data || data.battles.length === 0) {
      const isFiltered = activeFilterChips.length > 0;

      return (
        <div className="p-3">
          <EmptyState
            fill
            scene={isFiltered ? "search" : "battle"}
            icon={isFiltered ? SearchX : Swords}
            title={t("battlePanel.statistics.playerVsPlayer.emptyTitle")}
            description={t(
              "battlePanel.statistics.playerVsPlayer.emptyDescription",
            )}
            action={
              isFiltered && <ClearFiltersButton onClear={handleClearFilters} />
            }
          />
        </div>
      );
    }

    if (!usesTable) {
      return (
        <div>
          {data.battles.map((battle) => (
            <BattlePanelPvpBattleCard
              key={battle.battleId}
              battle={battle}
              link={getBattleLink(battle.battleId)}
            />
          ))}
        </div>
      );
    }

    return (
      <Table className="border-b">
        <TanStackTableHeader
          table={table}
          className={FILTERED_TABLE_HEADER_CLASS}
          rowClassName="border-b-1! border-border"
          headClassName="whitespace-nowrap"
        />
        <TanStackTableBody
          table={table}
          rowClassName="h-14 border-b border-border hover:bg-muted/40"
          cellClassName="relative whitespace-nowrap align-middle"
          renderCellContent={(cell, content) => (
            <TableRowLinkCell
              fill
              link={getBattleLink(cell.row.original.battleId)}
              primary={cell.column.id === "userWarrior"}
              label={t("battlePanel.list.openBattle")}
            >
              {content}
            </TableRowLinkCell>
          )}
        />
      </Table>
    );
  };

  return (
    <DetailPage
      name={`${myCharacter?.name ?? t("battlePanel.statistics.playerVsPlayer.characterFallback")} ${t("battleUi.overview.vs")} ${opponentName}`}
      meta={
        <span className="text-xs leading-tight text-muted-foreground">
          {isLoading ? (
            <SkeletonLine className="h-3 w-40" />
          ) : (
            myCharacter &&
            t("battlePanel.statistics.playerVsPlayer.subtitle", {
              level: myCharacter.lvl,
            })
          )}
        </span>
      }
    >
      <ResultsSurface
        filters={<StatisticsFilterToolbar {...filterProps} />}
        stackedFilters={<StatisticsStackedFilters {...filterProps} />}
        filtersLabel={t("battlePanel.filters.title")}
        chips={activeFilterChips}
        clearFiltersLabel={t("battlePanel.filters.clear")}
        onClearFilters={handleClearFilters}
        scrollResetKey={pageIndex}
        footer={paginationFooter}
      >
        {renderResults()}
      </ResultsSurface>
    </DetailPage>
  );
}
