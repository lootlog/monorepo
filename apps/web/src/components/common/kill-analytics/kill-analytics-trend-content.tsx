import { type ReactNode, useState } from "react";
import {
  type ColumnDef,
  type SortingState,
  useTable,
} from "@tanstack/react-table";
import { Table } from "@lootlog/ui/components/table";
import { SCROLLER_STICKY_TABLE_HEADER_CLASS } from "@/components/common/page-sticky-table-header";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import {
  StatisticsViewToggle,
  type StatisticsView,
} from "../statistics-view-toggle";
import { TanStackTableBody } from "@/components/ui/tanstack-table-body";
import { TanStackTableHeader } from "@/components/ui/tanstack-table-header";
import { SortableColumnHeader } from "@/components/ui/sortable-column-header";
import { coreTableFeatures } from "@/lib/tanstack-table-features";
import { orderBy } from "es-toolkit";
// oxlint-disable-next-line react-doctor/prefer-dynamic-import -- This chart implementation is loaded only by its lazy wrapper; Recharts stays inside that async boundary.
import { CartesianGrid, BarChart, Bar, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@lootlog/ui/components/chart";
import { useTranslation } from "react-i18next";
import { ChartSection } from "@/components/common/chart-section";
import {
  formatStatisticsDate,
  formatStatisticsDateHour,
  formatStatisticsDay,
  formatStatisticsHour,
} from "./format-statistics-date";
import { CHART_SERIES_ANIMATION } from "@/lib/motion";
import { formatNumber } from "@lootlog/domain/locale";

type KillAnalyticsTrendPoint = {
  date: string;
  kills: number | null;
  partial?: boolean;
};

type KillAnalyticsTrendProps = {
  title: string;
  description?: ReactNode;
  emptyMessage?: string;
  data: KillAnalyticsTrendPoint[];
  peakKills?: number;
  granularity?: "day" | "hour";
};

export function KillAnalyticsTrend({
  title,
  description,
  emptyMessage,
  data,
  peakKills,
  granularity = "day",
}: KillAnalyticsTrendProps) {
  const { t } = useTranslation();

  const [formatLabel, formatTick] =
    granularity === "hour"
      ? [formatStatisticsDateHour, formatStatisticsHour]
      : [formatStatisticsDate, formatStatisticsDay];

  const [view, setView] = useState<StatisticsView>("chart");

  const chartData = peakKills
    ? data.map((point) =>
        point.kills === peakKills
          ? { ...point, fill: "var(--kill-peak, var(--chart-2))" }
          : point,
      )
    : data;

  const partialDates = new Set(
    data.flatMap((point) => (point.partial ? [point.date] : [])),
  );

  const columns: ColumnDef<
    typeof coreTableFeatures,
    KillAnalyticsTrendPoint
  >[] = [
    {
      accessorKey: "date",
      header: ({ column }) => (
        <SortableColumnHeader column={column} align="start">
          {t("statistics.date")}
        </SortableColumnHeader>
      ),
      cell: ({ row: { original: day } }) => (
        <>
          {formatLabel(day.date)}
          {day.partial && (
            <span className="ml-2 text-xs text-muted-foreground">
              {t("statistics.partial")}
            </span>
          )}
        </>
      ),
    },
    {
      accessorKey: "kills",
      header: ({ column }) => (
        <SortableColumnHeader column={column} align="end">
          {t("statistics.kills")}
        </SortableColumnHeader>
      ),
      cell: ({ row: { original: day } }) =>
        day.kills === null ? t("statistics.unknown") : formatNumber(day.kills),
    },
  ];

  const [sorting, setSorting] = useState<SortingState>([
    { id: "date", desc: true },
  ]);

  const sort = sorting[0] ?? { id: "date", desc: true };

  const direction = sort.desc ? "desc" : "asc";

  const rows =
    sort.id === "kills"
      ? orderBy(
          data,
          [(day) => day.kills === null, (day) => day.kills ?? 0],
          ["asc", direction],
        )
      : orderBy(data, [(day) => day.date], [direction]);

  const table = useTable({
    features: coreTableFeatures,
    data: rows,
    columns,
    getRowId: (day) => day.date,
    manualSorting: true,
    onSortingChange: setSorting,
    state: { sorting },
  });

  return (
    <ChartSection
      title={title}
      description={description}
      emptyMessage={emptyMessage}
      flush={!emptyMessage && view === "table"}
      actions={
        emptyMessage ? undefined : (
          <StatisticsViewToggle value={view} onValueChange={setView} />
        )
      }
    >
      {view === "chart" ? (
        <ChartContainer
          className="h-64 min-w-0"
          role="img"
          aria-label={title}
          config={{
            kills: { label: t("statistics.kills"), color: "var(--primary)" },
          }}
        >
          <BarChart data={chartData} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatTick}
              minTickGap={36}
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              width={42}
              fontSize={11}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <ChartTooltip
              content=<ChartTooltipContent
                labelFormatter={(date) =>
                  `${formatLabel(String(date))}${partialDates.has(String(date)) ? ` · ${t("statistics.partial")}` : ""}`
                }
              />
            />
            <Bar
              {...CHART_SERIES_ANIMATION}
              dataKey="kills"
              fill="var(--color-kills)"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      ) : (
        <ScrollArea className="h-[280px]">
          <Table aria-label={title}>
            <TanStackTableHeader
              table={table}
              className={SCROLLER_STICKY_TABLE_HEADER_CLASS}
              rowClassName="border-b-1! border-border hover:bg-transparent"
              getHeadClassName={(header) =>
                header.column.id === "kills" ? "text-right" : ""
              }
            />
            <TanStackTableBody
              table={table}
              rowHeaderColumnId="date"
              rowClassName="h-14 border-b border-border hover:bg-muted/40"
              getCellClassName={(cell) =>
                cell.column.id === "kills"
                  ? "text-right font-medium tabular-nums"
                  : "tabular-nums"
              }
            />
          </Table>
        </ScrollArea>
      )}
    </ChartSection>
  );
}
