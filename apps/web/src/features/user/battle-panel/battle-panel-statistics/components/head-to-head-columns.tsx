import { BattleLastResult } from "@/features/user/battle-panel/components/battle-last-result";
import { formatBattleMetric } from "@lootlog/battle-ui/lib/value-utils";
import type { ColumnDef } from "@tanstack/react-table";
import { SortableColumnHeader } from "@/components/ui/sortable-column-header";
import { BattlePanelH2hOpponentSummary } from "@/features/user/battle-panel/components/battle-panel-h2h-opponent-summary";
import type { HeadToHeadRecord } from "@/lib/api/battlelog-types";
import i18n from "@/i18n/config";
import type { coreTableFeatures } from "@/lib/tanstack-table-features";

export const headToHeadBaseColumns: ColumnDef<
  typeof coreTableFeatures,
  HeadToHeadRecord
>[] = [
  {
    accessorKey: "opponentName",
    header: i18n.t("battlePanel.statistics.columns.name"),
    cell: ({ row }) => (
      <BattlePanelH2hOpponentSummary
        record={row.original}
        className="max-w-[280px]"
      />
    ),
    enableSorting: false,
  },
  {
    accessorKey: "wins",
    header: ({ column }) => (
      <SortableColumnHeader column={column} align="end">
        {i18n.t("battlePanel.filters.results.won")}
      </SortableColumnHeader>
    ),
    cell: ({ row }) => (
      <div className="text-right tabular-nums">
        <span className="text-signal-ready font-medium">
          {row.original.wins}
        </span>
      </div>
    ),
  },
  {
    accessorKey: "losses",
    header: ({ column }) => (
      <SortableColumnHeader column={column} align="end">
        {i18n.t("battlePanel.filters.results.lost")}
      </SortableColumnHeader>
    ),
    cell: ({ row }) => (
      <div className="text-right tabular-nums">
        <span className="text-destructive font-medium">
          {row.original.losses}
        </span>
      </div>
    ),
  },
  {
    accessorKey: "totalBattles",
    header: ({ column }) => (
      <SortableColumnHeader column={column} align="end">
        {i18n.t("battlePanel.statistics.columns.total")}
      </SortableColumnHeader>
    ),
    cell: ({ row }) => (
      <div className="text-right tabular-nums font-medium">
        {row.original.totalBattles}
      </div>
    ),
  },
  {
    accessorKey: "winRate",
    header: ({ column }) => (
      <SortableColumnHeader column={column} align="end">
        {i18n.t("battlePanel.statistics.columns.winRate")}
      </SortableColumnHeader>
    ),
    cell: ({ row }) => (
      <div className="text-right tabular-nums">
        <span className="font-semibold">
          {formatBattleMetric(row.original.winRate)}%
        </span>
      </div>
    ),
  },
];

export const headToHeadLastBattleColumn: ColumnDef<
  typeof coreTableFeatures,
  HeadToHeadRecord
> = {
  accessorKey: "lastBattleDate",
  header: ({ column }) => (
    <SortableColumnHeader column={column} align="end">
      {i18n.t("battlePanel.statistics.columns.lastBattle")}
    </SortableColumnHeader>
  ),
  cell: ({ row }) => <BattleLastResult record={row.original} />,
};

export const headToHeadColumns: ColumnDef<
  typeof coreTableFeatures,
  HeadToHeadRecord
>[] = [...headToHeadBaseColumns, headToHeadLastBattleColumn];
