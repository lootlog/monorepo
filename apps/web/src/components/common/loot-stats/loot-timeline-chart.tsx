import { useState } from "react";
import {
  StatisticsViewToggle,
  type StatisticsView,
} from "../statistics-view-toggle";
import { LootTimelineTable } from "./loot-timeline-table";
import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@lootlog/ui/components/chart";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
// oxlint-disable-next-line react-doctor/prefer-dynamic-import -- this chart module is itself the lazily loaded chunk
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { useTranslation } from "react-i18next";
import type { LootStatsResponseDtoTimelineItem } from "@lootlog/client/main";
import { getLootRarityChartConfig } from "./loot-rarity-chart-config";
import { ChartSection } from "@/components/common/chart-section";
import {
  formatStatisticsDay,
  formatStatisticsHour,
} from "@/components/common/kill-analytics/format-statistics-date";

const tooltipDayFormatter = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});

const tooltipHourFormatter = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  timeZone: MARGONEM_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

type LootTimelineChartProps = {
  data?: LootStatsResponseDtoTimelineItem[];
  hourly?: boolean;
  isLoading?: boolean;
};

export const LootTimelineChart: React.FC<LootTimelineChartProps> = ({
  data,
  hourly = false,
  isLoading,
}) => {
  const { t } = useTranslation();

  const [view, setView] = useState<StatisticsView>("chart");

  const chartData =
    data?.map((point) => ({
      date: point.date,
      LEGENDARY: point.byRarity.LEGENDARY ?? 0,
      HEROIC: point.byRarity.HEROIC ?? 0,
    })) ?? [];

  const hasData = chartData.some((point) => point.LEGENDARY || point.HEROIC);
  const title = t("loots.stats.timeline.title");

  return (
    <ChartSection
      title={title}
      actions={
        hasData && <StatisticsViewToggle value={view} onValueChange={setView} />
      }
      flush={hasData && view === "table"}
      isLoading={isLoading}
      emptyMessage={hasData ? undefined : t("loots.stats.timeline.noData")}
    >
      {view === "table" ? (
        <LootTimelineTable rows={chartData} hourly={hourly} />
      ) : (
        <ChartContainer
          data-loot-timeline
          aria-label={title}
          config={getLootRarityChartConfig(t)}
          className="h-64 w-full"
        >
          <ComposedChart data={chartData} barGap={1} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="date"
              minTickGap={28}
              tickFormatter={
                hourly
                  ? formatStatisticsHour
                  : (date: string) => formatStatisticsDay(date.slice(0, 10))
              }
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              fontSize={11}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              fontSize={11}
              width={35}
              allowDecimals={false}
            />
            <ChartTooltip
              content=<ChartTooltipContent
                labelFormatter={(date) =>
                  (hourly ? tooltipHourFormatter : tooltipDayFormatter).format(
                    new Date(String(date)),
                  )
                }
              />
            />
            <ChartLegend itemSorter={null} content=<ChartLegendContent /> />
            {(["LEGENDARY", "HEROIC"] as const).map((rarity) =>
              chartData.length > 30 ? (
                <Line
                  key={rarity}
                  dataKey={rarity}
                  stroke={`var(--color-${rarity})`}
                  strokeDasharray={rarity === "LEGENDARY" ? "5 3" : undefined}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ) : (
                <Bar
                  key={rarity}
                  dataKey={rarity}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={32}
                  fill={`var(--color-${rarity})`}
                  isAnimationActive={false}
                />
              ),
            )}
          </ComposedChart>
        </ChartContainer>
      )}
    </ChartSection>
  );
};
