import { StatsRankingList } from "./components/stats-ranking-list";
import { StatsResultsSurface } from "./components/stats-results-surface";
import { formatLevel } from "@lootlog/domain/profession";
import { DetailNotFound } from "@/components/common/detail-not-found";
import { TablePaginationFooter } from "@/components/ui/table-pagination-footer";
import { Ghost } from "lucide-react";
import { formatNumber } from "@lootlog/domain/locale";
import { ROUTES } from "@/config/routes";
import type { KillStatsFiltersProps } from "@/features/kills/components/kill-stats-filters";
import { StatsDetailMeta } from "./components/stats-detail-meta";
import { StatsTableResults } from "./components/stats-table-results";
import { DetailPage } from "@/components/common/detail-page";
import { StatsDetailPageSkeleton } from "./stats-detail-page-skeleton";
import { StatsMobileListSkeleton } from "@/components/common/stats-mobile-list-skeleton";
import { useNpcKillersPage } from "./use-npc-killers-page";

export const NpcKillersPage = () => {
  const {
    isLoading,
    data,
    t,
    killers,
    search,
    handleSearchChange,
    settings,
    handlePeriodChange,
    hasActiveFilters,
    paginatedKillers,
    cursor,
    total,
    isCapped,
    hasPrev,
    hasNext,
    handlePreviousPage,
    handleNextPage,
    handleClearFilters,
    guildId,
  } = useNpcKillersPage();

  const filterProps: KillStatsFiltersProps = {
    period: settings.period,
    onPeriodChange: handlePeriodChange,
  };

  if (isLoading) {
    return (
      <StatsDetailPageSkeleton
        rowContent="text"
        mobileSkeleton={<StatsMobileListSkeleton media="name" />}
      />
    );
  }

  const npc = data?.npc;

  if (!npc) {
    return (
      <DetailNotFound
        icon={Ghost}
        title={t("kills.npcKillers.notFound")}
        description={t("kills.npcKillers.notFoundDescription")}
        backTo={ROUTES.guild.statsNpcs(guildId)}
        backLabel={t("kills.npcKillers.backToList")}
      />
    );
  }

  return (
    <DetailPage
      name={npc.npcName}
      meta={
        <StatsDetailMeta
          facts={[
            {
              key: "type",
              label: t("kills.columns.type"),
              value: t(`npcType.${npc.npcType}`),
            },
            {
              key: "level",
              label: t("kills.columns.level"),
              value: formatLevel(npc.npcLvl, npc.npcProf),
            },
            {
              key: "kills",
              label: t("kills.npcKillers.uniqueGuildKills"),
              value: formatNumber(npc.uniqueGuildKills),
            },
            {
              key: "members",
              label: t("kills.npcKillers.totalMembers"),
              value: `${formatNumber(killers.length)}${isCapped ? "+" : ""}`,
            },
          ]}
        />
      }
    >
      <StatsResultsSurface
        filters={filterProps}
        search={search}
        onSearch={handleSearchChange}
        onClear={handleClearFilters}
        placeholder={t("kills.npcKillers.searchPlaceholder")}
        scrollResetKey={cursor}
        footer={
          <TablePaginationFooter
            isEmpty={paginatedKillers.length === 0}
            totalLabel={
              isCapped && !settings.search
                ? t("kills.npcKillers.totalTop", { limit: total })
                : t("kills.fullRanking.total", { count: total })
            }
            hasPrev={hasPrev}
            hasNext={hasNext}
            onPreviousPage={handlePreviousPage}
            onNextPage={handleNextPage}
          />
        }
      >
        <StatsTableResults
          isLoading={false}
          emptyState={
            paginatedKillers.length === 0
              ? hasActiveFilters
                ? {
                    isFiltered: true,
                    title: t("kills.npcKillers.filteredNoData"),
                    description: t(
                      "kills.npcKillers.filteredNoDataDescription",
                    ),
                    onClearFilters: handleClearFilters,
                  }
                : {
                    isFiltered: false,
                    subject: "members",
                    title: t("kills.npcKillers.noKillers"),
                  }
              : undefined
          }
        >
          <StatsRankingList
            guildId={guildId}
            settings={settings}
            kind="members"
            entries={paginatedKillers}
          />
        </StatsTableResults>
      </StatsResultsSurface>
    </DetailPage>
  );
};
