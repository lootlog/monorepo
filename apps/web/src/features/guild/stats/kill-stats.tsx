import { useState } from "react";
import { StatsFilterActions } from "./components/stats-filter-actions";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { useStatsNpcType } from "./hooks/use-stats-npc-type";
import { countActiveKillStatsFilters } from "@/features/kills/components/count-active-kill-stats-filters";
import { useGetGuildKillStats } from "@lootlog/client/main";
import { useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FilterBar } from "@/components/common/filter-bar";
import { StatsComputedAt } from "@/components/common/stats-computed-at";
import "@/components/common/ranking-previews.css";
import {
  KillStatsFilters,
  type KillStatsFiltersProps,
} from "@/features/kills/components/kill-stats-filters";
import { KillStatsStackedFilters } from "@/features/kills/components/kill-stats-stacked-filters";
import { KillStatsOverview } from "@/components/common/kill-analytics/kill-stats-overview";
import { KillStatsTimeline } from "./components/kill-stats-timeline";
import { MemberLeaderboardCard } from "./components/member-leaderboard-card";
import { TopNpcsCard } from "./components/top-npcs-card";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import { useStatsSettings } from "./hooks/use-stats-settings";
import { buildGuildKillStatsParams } from "./utils/build-stats-query-params";
import { parseKillStatsLevel } from "@/features/kills/parse-kill-stats-level";

export const KillStats = () => {
  const { t } = useTranslation();
  const { guildId } = useParams({ from: "/_authenticated/$guildId" });

  const [npcType, setNpcType] = useStatsNpcType();

  const {
    settings,
    hasActiveFilters,
    setMinLvl,
    setMaxLvl,
    setPeriod,
    resetFilters,
  } = useStatsSettings();

  const killStatsParams = buildGuildKillStatsParams(settings);

  const query = useGetGuildKillStats({ guildId }, killStatsParams, {
    query: {
      enabled: Boolean(guildId),
      placeholderData: undefined,
    },
  });

  const { data, isPending: isLoading } = query;
  const [allTypes, setAllTypes] = useState(false);

  const useScoped =
    !allTypes &&
    Boolean(data?.timeline.points.some((point) => !point.killsByType));

  const scoped = useGetGuildKillStats(
    { guildId },
    { ...killStatsParams, npcTypes: [npcType] },
    {
      query: { enabled: useScoped, placeholderData: undefined },
    },
  );

  const filterProps: KillStatsFiltersProps = {
    period: settings.period,
    onPeriodChange: setPeriod,
    level: {
      minLvl: settings.minLvl,
      maxLvl: settings.maxLvl,
      onMinLvlChange: setMinLvl,
      onMaxLvlChange: setMaxLvl,
    },
  };

  const activeCount = countActiveKillStatsFilters(filterProps);

  const content = (
    <>
      <KillStatsOverview
        total={data?.overview.guildUniqueKills}
        types={TRACKABLE_NPC_TYPES.map((type) => ({
          type,
          kills: data?.overview.killsByType[type] ?? 0,
        }))}
        isLoading={isLoading}
        selectedType={npcType}
        onSelectType={(type) => {
          setAllTypes(false);
          setNpcType(type);
        }}
      />

      <div className="ranking-previews kill-rankings">
        <MemberLeaderboardCard
          settings={settings}
          data={data?.memberRanking}
          npcType={npcType}
          isLoading={isLoading}
          guildId={guildId}
          hasActiveFilters={hasActiveFilters}
        />
        <TopNpcsCard
          guildId={guildId}
          npcType={npcType}
          world={settings.world ?? undefined}
          minLvl={parseKillStatsLevel(settings.minLvl)}
          maxLvl={parseKillStatsLevel(settings.maxLvl)}
          period={settings.period}
        />
      </div>

      <KillStatsTimeline
        data={useScoped ? scoped.data?.timeline : data?.timeline}
        total={data?.overview.killsByType[npcType] ?? 0}
        npcType={npcType}
        allTypes={allTypes}
        onAllTypesChange={setAllTypes}
        isLoading={isLoading || (useScoped && scoped.isPending)}
        failed={useScoped && scoped.isError}
      />
    </>
  );

  return (
    <div>
      <h1 className="sr-only">{t("common.stats.kills")}</h1>
      <FilterBar
        toolbarMeta={
          <StatsComputedAt
            computedAt={data?.computedAt}
            isLoading={isLoading}
          />
        }
        ariaLabel={t("kills.filters.title")}
        stackedFilters={<KillStatsStackedFilters {...filterProps} />}
        activeFilterCount={activeCount}
        clearFiltersLabel={t("kills.filters.clear")}
        onClearFilters={resetFilters}
      >
        <StatsFilterActions activeCount={activeCount} onClear={resetFilters}>
          <KillStatsFilters {...filterProps} />
        </StatsFilterActions>
      </FilterBar>
      <StatisticsQueryState query={query} loading={content}>
        {content}
      </StatisticsQueryState>
    </div>
  );
};
