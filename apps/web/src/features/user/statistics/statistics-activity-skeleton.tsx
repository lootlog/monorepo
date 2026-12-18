import { KillStatsActivity } from "@/components/common/kill-analytics/kill-stats-activity";
import { ChartSection } from "@/components/common/chart-section";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";
import { useTranslation } from "react-i18next";
import { StatisticsTilesSkeleton } from "./statistics-tiles-skeleton";

export function StatisticsActivitySkeleton() {
  const { t } = useTranslation();

  return (
    <div role="status" aria-label={t("common.loading")}>
      <StatisticsTilesSkeleton section="playTime" />
      <StatsSectionColumns className="xl:grid-cols-3 xl:*:first:col-span-2">
        <ChartSection title={t("statistics.onlineTitle")} isLoading>
          {null}
        </ChartSection>
        <KillStatsActivity title={t("statistics.whenYouKill")} isLoading />
      </StatsSectionColumns>
      <ChartSection title={t("statistics.weeks")} isLoading loadingDescription>
        {null}
      </ChartSection>
    </div>
  );
}
