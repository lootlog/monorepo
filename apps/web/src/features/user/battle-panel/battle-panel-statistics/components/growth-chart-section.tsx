// oxlint-disable-next-line react-doctor/prefer-dynamic-import -- Both callers (PH and rating chart content) are loaded by lazy wrappers; this shared chart stays inside those async boundaries.
import { CartesianGrid, Curve, Line, LineChart, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@lootlog/ui/components/chart";
import { ChartSection } from "@/components/common/chart-section";
import { BattlePanelChartFrame } from "./battle-panel-chart-frame";
import { CHART_SERIES_ANIMATION } from "@/lib/motion";
import { sampleGrowthLine } from "./sample-growth-line";

const Y_AXIS_WIDTH = 44;

const RIGHT_MARGIN = 12;

const DATE_TICK_WIDTH = 86;

type GrowthChartSectionProps = {
  chartData: { date: string; value: number; delta: number | undefined }[];
  color: string;
  emptyMessage: string;
  isLoading?: boolean;
  label: string;
  title: string;
  tooltipDate: (value: string) => string;
  tooltipValue: (value: number, delta: number) => string;
};

export function GrowthChartSection({
  chartData,
  color,
  emptyMessage,
  isLoading,
  label,
  title,
  tooltipDate,
  tooltipValue,
}: GrowthChartSectionProps) {
  const chartConfig = {
    value: { label, color },
  } satisfies ChartConfig;

  return (
    <ChartSection
      title={title}
      isLoading={isLoading}
      emptyMessage={chartData.length === 0 ? emptyMessage : undefined}
    >
      <BattlePanelChartFrame className="h-64 w-full">
        {(width) => {
          const plotWidth = width - Y_AXIS_WIDTH - RIGHT_MARGIN;
          const dense = chartData.length > plotWidth;
          const ticks = Math.max(1, Math.floor(plotWidth / DATE_TICK_WIDTH));

          return (
            <ChartContainer
              data-battle-growth
              config={chartConfig}
              className="h-full min-w-0 w-full"
            >
              <LineChart
                accessibilityLayer
                data={chartData}
                margin={{ left: 0, top: 8, right: RIGHT_MARGIN, bottom: 0 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  interval={
                    dense
                      ? Math.ceil(chartData.length / ticks) - 1
                      : "preserveEnd"
                  }
                  minTickGap={48}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={4}
                  width={Y_AXIS_WIDTH}
                  domain={["auto", "auto"]}
                />
                <ChartTooltip
                  cursor={false}
                  content=<ChartTooltipContent
                    labelFormatter={(date) => tooltipDate(String(date ?? ""))}
                    formatter={(value, _name, properties) => {
                      const delta = Number(properties.payload?.delta);

                      return Number.isFinite(delta)
                        ? tooltipValue(Number(value), delta)
                        : null;
                    }}
                  />
                />
                <Line
                  {...CHART_SERIES_ANIMATION}
                  isAnimationActive={dense ? false : "auto"}
                  shape={
                    dense
                      ? (props) => (
                          <Curve
                            {...props}
                            points={sampleGrowthLine(props.points ?? [])}
                          />
                        )
                      : undefined
                  }
                  dataKey="value"
                  type="monotone"
                  stroke="var(--color-value)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ChartContainer>
          );
        }}
      </BattlePanelChartFrame>
    </ChartSection>
  );
}
