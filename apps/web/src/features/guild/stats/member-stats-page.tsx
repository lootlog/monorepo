import { StatsRankingList } from "./components/stats-ranking-list";
import { StatsResultsSurface } from "./components/stats-results-surface";
import { DetailNotFound } from "@/components/common/detail-not-found";
import { TablePaginationFooter } from "@/components/ui/table-pagination-footer";
import type { MemberKillsResponseDto } from "@lootlog/client/main";
import { UserX } from "lucide-react";
import { formatNumber } from "@lootlog/domain/locale";
import { ROUTES } from "@/config/routes";
import { StatsMobileListSkeleton } from "@/components/common/stats-mobile-list-skeleton";
import type { KillStatsFiltersProps } from "@/features/kills/components/kill-stats-filters";
import {
  NPC_TYPES_STRONGEST_FIRST,
  TRACKABLE_NPC_TYPES,
} from "@lootlog/domain/npc-type";
import { StatsDetailMeta } from "./components/stats-detail-meta";
import { MemberIdentity } from "@/components/common/member-identity";
import { getDiscordAvatarUrl } from "@lootlog/domain/discord-avatar";
import { StatsTableResults } from "./components/stats-table-results";
import { DetailPage } from "@/components/common/detail-page";
import { StatsDetailPageSkeleton } from "./stats-detail-page-skeleton";
import { useMemberStatsPage } from "./use-member-stats-page";

const getMemberStatsResponseView = (
  data: MemberKillsResponseDto | undefined,
) => ({
  npcs: data?.npcs ?? [],
  total: data?.total ?? 0,
  hasNext: Boolean(data?.nextCursor),
  totalParticipations: data?.overview?.totalParticipations ?? 0,
});

export const MemberStatsPage = () => {
  const {
    member,
    isLoading,
    t,
    data,
    settings,
    hasActiveFilters,
    firstRank,
    hasPrev,
    memberColor,
    search,
    handleSearchChange,
    handleNpcTypeChange,
    handleMinLvlChange,
    handleMaxLvlChange,
    handlePeriodChange,
    guildId,
    handlePreviousPage,
    handleNextPage,
    handleClearFilters,
  } = useMemberStatsPage();

  const { npcs, total, hasNext, totalParticipations } =
    getMemberStatsResponseView(data);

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

  if (!member) {
    if (isLoading) {
      return (
        <StatsDetailPageSkeleton
          mobileSkeleton={<StatsMobileListSkeleton media="npcTile" />}
        />
      );
    }

    return (
      <DetailNotFound
        icon={UserX}
        title={t("kills.memberStats.notFound")}
        description={t("kills.memberStats.notFoundDescription")}
        backTo={ROUTES.guild.statsRanking(guildId)}
        backLabel={t("kills.memberStats.backToRanking")}
      />
    );
  }

  const overview = data?.overview;

  const typeMetrics = NPC_TYPES_STRONGEST_FIRST.flatMap((type) => {
    const value = overview?.participationsByType[type] ?? 0;

    return value > 0
      ? [{ key: type, label: t(`npcType.${type}`), value: formatNumber(value) }]
      : [];
  });

  return (
    <DetailPage
      name={member.name}
      nameStyle={{ color: memberColor }}
      media={
        <MemberIdentity
          member={{ memberId: member.id }}
          fallback={{
            name: member.name,
            avatarUrl: getDiscordAvatarUrl(member.userId, member.avatar, 64),
          }}
          display="avatar"
        />
      }
      meta={
        <StatsDetailMeta
          facts={[
            {
              key: "total",
              label: t("kills.memberStats.subtitle"),
              value: formatNumber(totalParticipations),
            },
            ...typeMetrics,
          ]}
        />
      }
    >
      <StatsResultsSurface
        filters={filterProps}
        search={search}
        onSearch={handleSearchChange}
        onClear={handleClearFilters}
        placeholder={t("kills.memberStats.searchPlaceholder")}
        scrollResetKey={firstRank}
        footer={
          <TablePaginationFooter
            isEmpty={npcs.length === 0}
            totalLabel={t("kills.npcsList.total", { count: total })}
            hasPrev={hasPrev}
            hasNext={hasNext}
            onPreviousPage={handlePreviousPage}
            onNextPage={handleNextPage}
          />
        }
      >
        <StatsTableResults
          isLoading={isLoading}
          mobileSkeleton={<StatsMobileListSkeleton media="npcTile" />}
          emptyState={
            npcs.length === 0
              ? hasActiveFilters
                ? {
                    isFiltered: true,
                    title: t("kills.memberStats.filteredNoData"),
                    description: t(
                      "kills.memberStats.filteredNoDataDescription",
                    ),
                    onClearFilters: handleClearFilters,
                  }
                : {
                    isFiltered: false,
                    subject: "monsters",
                    title: t("kills.memberStats.noData"),
                  }
              : undefined
          }
        >
          <StatsRankingList
            guildId={guildId}
            settings={settings}
            kind="monsters"
            entries={npcs}
            offset={firstRank}
          />
        </StatsTableResults>
      </StatsResultsSurface>
    </DetailPage>
  );
};
