import { useTranslation } from "react-i18next";
import { LootStatsBreakdown } from "@/components/common/loot-stats/loot-stats-breakdown";
import { LootOverviewCards } from "@/components/common/loot-stats/loot-overview-cards";
import { StatisticsLegends } from "./statistics-legends";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { StatisticsMonsterLegends } from "./statistics-monster-legends";
import { StatisticsAllLegendsLink } from "./statistics-all-legends-link";
import { PREVIEW_SIZE } from "@/components/common/leaderboard-preview";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import type { StatisticsSearch } from "./statistics-search";
import { useStatisticsLootStats } from "./use-statistics-loot-stats";

export function StatisticsLoots({ search }: { search: StatisticsSearch }) {
  const { t } = useTranslation();
  const query = useStatisticsLootStats(search);
  const { data, isPending: isLoading } = query;

  const content = (
    <>
      <LootOverviewCards
        data={data?.overview}
        caughtLegendaryItems={data?.overview.caughtLegendaryItems}
        isLoading={isLoading}
      />
      <LootStatsBreakdown data={data} isLoading={isLoading}>
        <StatisticsLegends
          legends={data?.legends}
          isLoading={isLoading}
          size={PREVIEW_SIZE}
          actions={<StatisticsAllLegendsLink search={search} />}
        />
        <StatisticsMonsterLegends
          monsters={data?.monsters}
          isLoading={isLoading}
          size={PREVIEW_SIZE}
          actions={
            <ChevronLink
              render=<Link
                to="/@me/statistics"
                search={{ ...search, tab: "monsters" }}
              />
            >
              {t("statistics.allMonsters")}
            </ChevronLink>
          }
        />
      </LootStatsBreakdown>
    </>
  );

  return (
    <StatisticsQueryState query={query} loading={content}>
      {content}
    </StatisticsQueryState>
  );
}
