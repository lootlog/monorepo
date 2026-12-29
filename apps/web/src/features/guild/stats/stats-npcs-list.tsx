import { StatsRankingList } from "./components/stats-ranking-list";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { StatsResultsSurface } from "./components/stats-results-surface";
import { TablePaginationFooter } from "@/components/ui/table-pagination-footer";
import type { KillStatsFiltersProps } from "@/features/kills/components/kill-stats-filters";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import { StatsMobileListSkeleton } from "@/components/common/stats-mobile-list-skeleton";
import { StatsTableResults } from "./components/stats-table-results";
import { useStatsNpcsListModel } from "./use-stats-npcs-list-model";

export const StatsNpcsList = () => {
  const {
    t,
    search,
    handleSearchChange,
    settings,
    handleNpcTypeChange,
    handleMinLvlChange,
    handleMaxLvlChange,
    handlePeriodChange,
    query,
    paginatedData,
    hasActiveFilters,
    cursor,
    guildId,
    total,
    isCapped,
    hasPrev,
    hasNext,
    handlePreviousPage,
    handleNextPage,
    handleClearFilters,
  } = useStatsNpcsListModel();

  const filterProps: KillStatsFiltersProps = {
    period: settings.period,
    onPeriodChange: handlePeriodChange,
    level: {
      minLvl: settings.minLvl,
      maxLvl: settings.maxLvl,
      onMinLvlChange: handleMinLvlChange,
      onMaxLvlChange: handleMaxLvlChange,
    },
    npcType: {
      types: TRACKABLE_NPC_TYPES,
      value: settings.npcType === "ALL" ? undefined : settings.npcType,
      onValueChange: handleNpcTypeChange,
    },
  };

  const results = (
    <StatsTableResults
      isLoading={query.isPending}
      mobileSkeleton={<StatsMobileListSkeleton media="npcTile" />}
      emptyState={
        paginatedData.length === 0
          ? hasActiveFilters
            ? {
                isFiltered: true,
                title: t("kills.topNpcs.filteredNoData"),
                description: t("kills.topNpcs.filteredNoDataDescription"),
                onClearFilters: handleClearFilters,
              }
            : {
                isFiltered: false,
                subject: "monsters",
                title: t("kills.topNpcs.noData"),
              }
          : undefined
      }
    >
      <StatsRankingList
        guildId={guildId}
        settings={settings}
        kind="monsters"
        entries={paginatedData}
        offset={cursor}
      />
    </StatsTableResults>
  );

  return (
    <>
      <h1 className="sr-only">{t("kills.npcsList.title")}</h1>
      <StatsResultsSurface
        filters={filterProps}
        search={search}
        onSearch={handleSearchChange}
        onClear={handleClearFilters}
        placeholder={t("kills.npcsList.searchPlaceholder")}
        scrollResetKey={cursor}
        footer={
          <TablePaginationFooter
            isEmpty={paginatedData.length === 0}
            totalLabel={
              isCapped
                ? t("kills.npcsList.totalTop", { limit: total })
                : t("kills.npcsList.total", { count: total })
            }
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
