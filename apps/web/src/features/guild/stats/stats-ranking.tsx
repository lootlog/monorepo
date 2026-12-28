import { RankingSortControl } from "./components/ranking-sort-control";
import { StatsRankingList } from "./components/stats-ranking-list";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { StatsResultsSurface } from "./components/stats-results-surface";
import { TablePaginationFooter } from "@/components/ui/table-pagination-footer";
import type { KillStatsFiltersProps } from "@/features/kills/components/kill-stats-filters";
import { StatsMobileListSkeleton } from "@/components/common/stats-mobile-list-skeleton";
import { StatsTableResults } from "./components/stats-table-results";
import { useStatsRankingModel } from "./use-stats-ranking-model";

export const StatsRanking = () => {
  const {
    t,
    handleSearchChange,
    settings,
    handleMinLvlChange,
    handleMaxLvlChange,
    handlePeriodChange,
    query,
    paginatedData,
    hasActiveFilters,
    cursor,
    activeNpcTypes,
    sort,
    setRankingSort,
    guildId,
    total,
    hasPrev,
    hasNext,
    handlePreviousPage,
    handleNextPage,
    handleClearFilters,
    search,
  } = useStatsRankingModel();

  const filterProps: KillStatsFiltersProps = {
    period: settings.period,
    onPeriodChange: handlePeriodChange,
    level: {
      minLvl: settings.minLvl,
      maxLvl: settings.maxLvl,
      onMinLvlChange: handleMinLvlChange,
      onMaxLvlChange: handleMaxLvlChange,
    },
  };

  const results = (
    <StatsTableResults
      isLoading={query.isPending}
      rowContent="text"
      mobileSkeleton={<StatsMobileListSkeleton media="name" />}
      emptyState={
        paginatedData.length === 0
          ? hasActiveFilters
            ? {
                isFiltered: true,
                title: t("kills.memberRanking.filteredNoData"),
                description: t("kills.memberRanking.filteredNoDataDescription"),
                onClearFilters: handleClearFilters,
              }
            : {
                isFiltered: false,
                subject: "members",
                title: t("kills.memberRanking.noData"),
              }
          : undefined
      }
    >
      <StatsRankingList
        guildId={guildId}
        settings={settings}
        kind="members"
        entries={paginatedData}
        ranking={{ types: activeNpcTypes, sort, onChange: setRankingSort }}
      />
    </StatsTableResults>
  );

  return (
    <>
      <h1 className="sr-only">{t("kills.fullRanking.title")}</h1>
      <StatsResultsSurface
        filters={filterProps}
        search={search}
        onSearch={handleSearchChange}
        onClear={handleClearFilters}
        placeholder={t("kills.fullRanking.searchPlaceholder")}
        scrollResetKey={`${cursor}-${sort.field}-${sort.asc}`}
        toolbarMeta={
          <RankingSortControl
            types={activeNpcTypes}
            sort={sort}
            onChange={setRankingSort}
          />
        }
        footer={
          <TablePaginationFooter
            isEmpty={paginatedData.length === 0}
            totalLabel={t("kills.fullRanking.total", { count: total })}
            hasPrev={hasPrev}
            hasNext={hasNext}
            onPreviousPage={handlePreviousPage}
            onNextPage={handleNextPage}
          />
        }
      >
        <StatisticsQueryState query={query} loading={results}>
          {results}
        </StatisticsQueryState>
      </StatsResultsSurface>
    </>
  );
};
