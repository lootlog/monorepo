import type { RatingGrowthDayResponseDto } from "@lootlog/client/battlelog";
import { formatSignedBattleMetric } from "@lootlog/battle-ui/lib/value-utils";
import { useTranslation } from "react-i18next";
import { formatStatisticsDay } from "@/components/common/kill-analytics/format-statistics-date";
import { BATTLE_HEX_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { GrowthChartSection } from "./growth-chart-section";

interface RatingGrowthChartProps {
  data: RatingGrowthDayResponseDto[];
  isLoading?: boolean;
}

export function RatingGrowthChart({ data, isLoading }: RatingGrowthChartProps) {
  const { t } = useTranslation();

  const chartData = data.flatMap((day) => {
    const date = formatStatisticsDay(day.date);

    return day.ratings.map((value, index) => ({
      date,
      value,
      delta: day.deltas[index],
    }));
  });

  return (
    <GrowthChartSection
      chartData={chartData}
      color={BATTLE_HEX_COLORS.chart.rating}
      emptyMessage={t("battlePanel.statistics.ratingGrowth.empty")}
      isLoading={isLoading}
      label={t("battlePanel.statistics.ratingGrowth.chartLabel")}
      title={t("battlePanel.statistics.ratingGrowth.title")}
      tooltipDate={(date) =>
        t("battlePanel.statistics.ratingGrowth.tooltipDate", { date })
      }
      tooltipValue={(value, ratingDelta) =>
        t("battlePanel.statistics.ratingGrowth.tooltipValue", {
          value,
          delta: formatSignedBattleMetric(ratingDelta),
        })
      }
    />
  );
}
