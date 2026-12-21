import type { PhGrowthDayResponseDto } from "@lootlog/client/battlelog";
import { useTranslation } from "react-i18next";
import { formatStatisticsDay } from "@/components/common/kill-analytics/format-statistics-date";
import { BATTLE_HEX_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { GrowthChartSection } from "./growth-chart-section";

interface PhGrowthChartProps {
  data: PhGrowthDayResponseDto[];
  isLoading?: boolean;
}

export function PhGrowthChart({ data, isLoading }: PhGrowthChartProps) {
  const { t } = useTranslation();

  let cumulativePh = 0;
  const chartData = [];

  for (const day of data) {
    const date = formatStatisticsDay(day.date);

    for (const delta of day.ph) {
      cumulativePh += delta;
      chartData.push({ date, value: cumulativePh, delta });
    }
  }

  return (
    <GrowthChartSection
      chartData={chartData}
      color={BATTLE_HEX_COLORS.chart.honorPoints}
      emptyMessage={t("battlePanel.statistics.phGrowth.empty")}
      isLoading={isLoading}
      label={t("battlePanel.statistics.phGrowth.chartLabel")}
      title={t("battlePanel.statistics.phGrowth.title")}
      tooltipDate={(date) =>
        t("battlePanel.statistics.phGrowth.tooltipDate", { date })
      }
      tooltipValue={(value, ph) =>
        t("battlePanel.statistics.phGrowth.tooltipValue", {
          value,
          ph,
        })
      }
    />
  );
}
