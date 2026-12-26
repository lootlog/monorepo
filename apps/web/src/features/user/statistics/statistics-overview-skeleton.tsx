import { Skeleton } from "@lootlog/ui/components/skeleton";
import { StatisticsTilesSkeleton } from "./statistics-tiles-skeleton";
import { useTranslation } from "react-i18next";
import { BandSection } from "@lootlog/ui/components/band-section";
import { KillStatsOverview } from "@/components/common/kill-analytics/kill-stats-overview";
import { KillAnalyticsTrendSkeleton } from "@/components/common/kill-analytics/kill-analytics-trend-skeleton";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";
import { StatisticsLegends } from "./statistics-legends";
import { STATISTICS_PREVIEW_SIZE } from "./statistics-top-npcs";

export function StatisticsOverviewSkeleton() {
  const { t } = useTranslation();

  return (
    <div role="status" aria-label={t("common.loading")}>
      <KillStatsOverview
        totalDetail={<Skeleton className="h-4 w-24" />}
        isLoading
        types={TRACKABLE_NPC_TYPES.flatMap((type) =>
          type === "ELITE3" ? [] : [{ type, kills: 0 }],
        )}
      />
      <BandSection
        id="statistics-records-loading"
        title={t("kills.records.title")}
        tiled
      >
        <StatisticsTilesSkeleton section="records" />
      </BandSection>
      <StatsSectionColumns className="xl:grid-cols-3 xl:*:first:col-span-2">
        <KillAnalyticsTrendSkeleton title={t("statistics.daily")} />
        <StatsLeaderboardSection
          title={t("statistics.worlds")}
          isLoading
          loadingRows={3}
        >
          {null}
        </StatsLeaderboardSection>
      </StatsSectionColumns>
      <StatsSectionColumns fill className="xl:grid-cols-2">
        <StatsLeaderboardSection
          title={t("statistics.ranking")}
          isLoading
          loadingRows={STATISTICS_PREVIEW_SIZE}
        >
          {null}
        </StatsLeaderboardSection>
        <StatisticsLegends isLoading size={STATISTICS_PREVIEW_SIZE} />
      </StatsSectionColumns>
    </div>
  );
}
