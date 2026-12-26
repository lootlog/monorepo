import { FILTERED_TABLE_HEADER_CLASS } from "@/components/common/page-sticky-table-header";
import { TanStackTableBody } from "@/components/ui/tanstack-table-body";
import { TanStackTableHeader } from "@/components/ui/tanstack-table-header";
import type { coreTableFeatures } from "@/lib/tanstack-table-features";
import { Table } from "@lootlog/ui/components/table";
import type { RowData, Table as TanStackTable } from "@tanstack/react-table";
import { VIEWER_ROW_CLASS } from "@/components/common/viewer-row";
import { cn } from "cn";

export const STATS_TABLE_POSITION_COLUMN_ID = "position";

export const STATS_TABLE_MOVEMENT_COLUMN_ID = "movement";

export const STATS_TABLE_TYPE_COLUMN_ID = "type";

export const STATS_TABLE_COUNT_COLUMN_ID = "count";

const getHeadClassName = (columnId: string, ranked: boolean) => {
  if (columnId === STATS_TABLE_POSITION_COLUMN_ID) {
    return "w-14 text-center";
  }

  if (columnId === STATS_TABLE_MOVEMENT_COLUMN_ID) return "w-12 text-center";

  if (columnId === "identity") return "min-w-40";

  if (columnId.startsWith(STATS_TABLE_COUNT_COLUMN_ID)) {
    if (!ranked) return "text-right";

    return columnId === STATS_TABLE_COUNT_COLUMN_ID
      ? "w-28 text-right"
      : "w-[10%] text-right";
  }

  return "";
};

const getCellClassName = (columnId: string) => {
  if (
    columnId === STATS_TABLE_POSITION_COLUMN_ID ||
    columnId === STATS_TABLE_MOVEMENT_COLUMN_ID
  ) {
    return "text-center";
  }

  if (columnId === "identity") return "whitespace-normal [&_button]:relative";

  if (columnId === STATS_TABLE_TYPE_COLUMN_ID) {
    return "text-sm text-muted-foreground";
  }

  return "";
};

type StatsTableProps<TData extends RowData> = {
  table: TanStackTable<typeof coreTableFeatures, TData>;
  className?: string;
  rowHeaderColumnId?: string;
  isViewerRow?: (row: TData) => boolean;
};

export const StatsTable = <TData extends RowData>({
  table,
  className,
  rowHeaderColumnId,
  isViewerRow,
}: StatsTableProps<TData>) => (
  <Table className={className}>
    <TanStackTableHeader
      table={table}
      className={FILTERED_TABLE_HEADER_CLASS}
      rowClassName="border-b-1! border-border hover:bg-transparent"
      getHeadClassName={(header) =>
        getHeadClassName(header.column.id, rowHeaderColumnId === "identity")
      }
    />
    <TanStackTableBody
      table={table}
      rowHeaderColumnId={rowHeaderColumnId}
      getRowClassName={(row) =>
        cn(
          "h-14 border-b border-border hover:bg-muted/40",
          isViewerRow?.(row.original) && VIEWER_ROW_CLASS,
        )
      }
      getCellClassName={(cell) => getCellClassName(cell.column.id)}
      getRowProps={(row) => ({
        "aria-current": isViewerRow?.(row.original) || undefined,
      })}
    />
  </Table>
);
