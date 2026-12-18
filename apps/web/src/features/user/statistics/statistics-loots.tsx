import { useTranslation } from "react-i18next";
import { LootStatsBreakdown } from "@/components/common/loot-stats/loot-stats-breakdown";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";
import { LootOverviewCards } from "@/components/common/loot-stats/loot-overview-cards";
import { StatisticsLegends } from "./statistics-legends";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { StatisticsMonsterLegends } from "./statistics-monster-legends";
import { StatisticsAllLegendsLink } from "./statistics-all-legends-link";
import { STATISTICS_PREVIEW_SIZE } from "./statistics-top-npcs";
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
      <LootStatsBreakdown data={data} isLoading={isLoading} />
      <StatsSectionColumns fill className="xl:grid-cols-2">
        <StatisticsLegends
          legends={data?.legends}
          isLoading={isLoading}
          size={STATISTICS_PREVIEW_SIZE}
          actions={<StatisticsAllLegendsLink search={search} />}
        />
        <StatisticsMonsterLegends
          monsters={data?.monsters}
          isLoading={isLoading}
          size={STATISTICS_PREVIEW_SIZE}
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
      </StatsSectionColumns>
    </>
  );

  return (
    <StatisticsQueryState query={query} loading={content}>
      {content}
    </StatisticsQueryState>
  );
}
