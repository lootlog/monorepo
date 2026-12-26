import { KillAnalyticsTrendSkeleton } from "@/components/common/kill-analytics/kill-analytics-trend-skeleton";
import type { GuildKillStatsResponseDtoTimeline } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { ChartSection } from "@/components/common/chart-section";
import { KillAnalyticsTrend } from "@/components/common/kill-analytics/kill-analytics-trend";
import { maxBy } from "es-toolkit";
import {
  formatStatisticsDate,
  formatStatisticsDateHour,
} from "@/components/common/kill-analytics/format-statistics-date";
import { formatNumber } from "@lootlog/domain/locale";

type KillStatsTimelineProps = {
  data?: GuildKillStatsResponseDtoTimeline;
  isLoading?: boolean;
};

export const KillStatsTimeline = ({
  data,
  isLoading = false,
}: KillStatsTimelineProps) => {
  const { t } = useTranslation();

  const title =
    data?.unit === "hour" ? t("statistics.hourly") : t("statistics.daily");

  if (isLoading) return <KillAnalyticsTrendSkeleton title={title} />;

  if (!data) return null;

  const best = maxBy(data.points, (point) => point.kills);

  if (!best || !best.kills) {
    return (
      <ChartSection
        title={title}
        emptyMessage={
          data.untimedKills > 0
            ? t("kills.timeline.unavailable")
            : t("statistics.noData")
        }
      >
        {null}
      </ChartSection>
    );
  }

  const details = [
    t("kills.timeline.peak", {
      date:
        data.unit === "hour"
          ? formatStatisticsDateHour(best.date)
          : formatStatisticsDate(best.date),
      kills: formatNumber(best.kills),
    }),
  ];

  const firstDate = data.points[0]?.date;

  if (data.untimedKills > 0 && firstDate) {
    details.push(
      t("kills.timeline.untimed", {
        date: formatStatisticsDate(firstDate),
        kills: formatNumber(data.untimedKills),
      }),
    );
  }

  return (
    <KillAnalyticsTrend
      title={title}
      description={details.join(" ")}
      granularity={data.unit}
      peakKills={best.kills}
      data={data.points}
    />
  );
};
