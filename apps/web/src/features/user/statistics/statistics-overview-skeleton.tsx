import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";
import { KillStatsOverview } from "@/components/common/kill-analytics/kill-stats-overview";
import { KillAnalyticsTrendSkeleton } from "@/components/common/kill-analytics/kill-analytics-trend-skeleton";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";
import { StatisticsLegends } from "./statistics-legends";
import { STATISTICS_PREVIEW_SIZE } from "./statistics-top-npcs";
import { OVERVIEW_COLUMNS } from "./statistics-overview";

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
      <KillAnalyticsTrendSkeleton title={t("statistics.daily")} />
      <StatsSectionColumns fill className={OVERVIEW_COLUMNS}>
        <StatsLeaderboardSection
          title={t("statistics.ranking")}
          isLoading
          loadingRows={STATISTICS_PREVIEW_SIZE}
        >
          {null}
        </StatsLeaderboardSection>
        <StatisticsLegends isLoading size={STATISTICS_PREVIEW_SIZE} />
        <StatsLeaderboardSection
          title={t("statistics.worlds")}
          isLoading
          loadingRows={3}
        >
          {null}
        </StatsLeaderboardSection>
      </StatsSectionColumns>
    </div>
  );
}
