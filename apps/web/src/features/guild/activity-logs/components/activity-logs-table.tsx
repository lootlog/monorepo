import { ActivityLogTime } from "./activity-log-time";
import { ActivityLogMember } from "./activity-log-member";
import { ActivityLogSource } from "./activity-log-source";
import { ActivityLogActor } from "./activity-log-actor";
import { ActivityLogsTableLayout } from "./activity-logs-table-layout";
import { TanStackTableHeader } from "@/components/ui/tanstack-table-header";
import { VirtualTableSpacerRow } from "@/components/ui/virtual-table-spacer-row";
import { coreTableFeatures } from "@/lib/tanstack-table-features";
import type { PaginatedActivitiesResponseDtoDataItem as Activity } from "@lootlog/client/activity";
import { TableBody, TableCell, TableRow } from "@lootlog/ui/components/table";
import { flexRender, useTable } from "@tanstack/react-table";
import type { VirtualItem } from "@tanstack/react-virtual";
import { cn } from "cn";
import { FILTERED_TABLE_HEADER_CLASS } from "@/components/common/page-sticky-table-header";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { ActivityLogDetailsDialog } from "./activity-log-details-dialog";
import { ActivityLogEvent } from "./activity-log-event";
import {
  ACTIVITY_LOGS_DETAILS_COLUMN_ID,
  useActivityLogsTableColumns,
} from "./use-activity-logs-table-columns";

type ActivityLogsTableProps = {
  activities: Activity[];
  usesTable: boolean;
  virtualRows: VirtualItem[];
  padding: { top: number; bottom: number };
};

const NO_TABLE_ROWS: Activity[] = [];

export const ActivityLogsTable = ({
  activities,
  usesTable,
  virtualRows,
  padding,
}: ActivityLogsTableProps) => {
  const columns = useActivityLogsTableColumns();

  const table = useTable({
    features: coreTableFeatures,
    data: usesTable ? activities : NO_TABLE_ROWS,
    columns,
    getRowId: (activity) => activity.id,
  });

  const rows = table.getRowModel().rows;

  const { top: topPadding, bottom: bottomPadding } = padding;

  if (!usesTable) {
    return (
      <ul>
        {topPadding > 0 && (
          <li aria-hidden="true" style={{ height: topPadding }} />
        )}
        {virtualRows.map((virtualRow) => {
          const activity = activities[virtualRow.index];

          if (!activity) return null;

          return (
            <li
              key={virtualRow.key}
              data-list-tile
              className={cn(
                "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center content-center gap-x-2 gap-y-1.5",
                activity.actorSnapshot ? "h-26" : "h-16",
                LIST_TILE_RULE_CLASS,
                LIST_TILE_INSET_CLASS,
              )}
            >
              <div className="min-w-0">
                <ActivityLogMember discordId={activity.discordId} />
                <div className="mt-1 flex min-w-0 items-center gap-2">
                  <ActivityLogEvent type={activity.type} />
                  <ActivityLogSource activity={activity} />
                </div>
              </div>
              <ActivityLogTime createdAt={activity.createdAt} />
              <ActivityLogDetailsDialog activity={activity} />
              {activity.actorSnapshot && (
                <div className="col-span-full min-w-0">
                  <ActivityLogActor activity={activity} />
                </div>
              )}
            </li>
          );
        })}
        {bottomPadding > 0 && (
          <li aria-hidden="true" style={{ height: bottomPadding }} />
        )}
      </ul>
    );
  }

  return (
    <ActivityLogsTableLayout>
      <TanStackTableHeader
        table={table}
        className={FILTERED_TABLE_HEADER_CLASS}
        rowClassName="border-b-1! border-border hover:bg-transparent"
      />
      <TableBody>
        <VirtualTableSpacerRow colSpan={columns.length} height={topPadding} />
        {virtualRows.map((virtualRow) => {
          const row = rows[virtualRow.index];

          if (!row) return null;

          return (
            <TableRow
              key={virtualRow.key}
              className="h-14 border-b border-border hover:bg-muted/40"
            >
              {row.getVisibleCells().map((cell) => (
                <TableCell
                  key={cell.id}
                  className={
                    cell.column.id === ACTIVITY_LOGS_DETAILS_COLUMN_ID
                      ? "text-right"
                      : ""
                  }
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          );
        })}
        <VirtualTableSpacerRow
          colSpan={columns.length}
          height={bottomPadding}
        />
      </TableBody>
    </ActivityLogsTableLayout>
  );
};
