import { formatNumber } from "@lootlog/domain/locale";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@lootlog/ui/components/table";
import { useTranslation } from "react-i18next";
import { SCROLLER_STICKY_TABLE_HEADER_CLASS } from "../page-sticky-table-header";
import {
  formatStatisticsDate,
  formatStatisticsDateHour,
} from "../kill-analytics/format-statistics-date";

type LootTimelineTableProps = {
  hourly: boolean;
  rows: { date: string; LEGENDARY: number; HEROIC: number }[];
};

export function LootTimelineTable({ rows, hourly }: LootTimelineTableProps) {
  const { t } = useTranslation();

  return (
    <ScrollArea className="h-74" orientation="vertical" scrollFade>
      <Table
        aria-label={t("loots.stats.timeline.title")}
        className="table-fixed"
      >
        <TableHeader className={SCROLLER_STICKY_TABLE_HEADER_CLASS}>
          <TableRow>
            <TableHead scope="col" className="pl-3 sm:pl-4">
              {t("statistics.date")}
            </TableHead>
            <TableHead scope="col" className="text-right">
              {t("loots.stats.rarity.legendary")}
            </TableHead>
            <TableHead scope="col" className="text-right pr-3 sm:pr-4">
              {t("loots.stats.rarity.heroic")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows
            .slice()
            .reverse()
            .map((row) => (
              <TableRow key={row.date}>
                <TableCell
                  as="th"
                  scope="row"
                  className="pl-3 text-left font-medium whitespace-normal tabular-nums sm:pl-4"
                >
                  {hourly
                    ? formatStatisticsDateHour(row.date)
                    : formatStatisticsDate(row.date.slice(0, 10))}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatNumber(row.LEGENDARY)}
                </TableCell>
                <TableCell className="text-right pr-3 tabular-nums sm:pr-4">
                  {formatNumber(row.HEROIC)}
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </ScrollArea>
  );
}
