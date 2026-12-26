import type { coreTableFeatures } from "@/lib/tanstack-table-features";
import type { PaginatedActivitiesResponseDtoDataItem as Activity } from "@lootlog/client/activity";
import type { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { ActivityLogActor } from "./activity-log-actor";
import { ActivityLogDetailsPopover } from "./activity-log-details-popover";
import { ActivityLogEvent } from "./activity-log-event";
import { ActivityLogTime } from "./activity-log-time";
import { ActivityLogSource } from "./activity-log-source";
import { ActivityLogMember } from "./activity-log-member";

export const ACTIVITY_LOGS_DETAILS_COLUMN_ID = "details";

export const useActivityLogsTableColumns = (): ColumnDef<
  typeof coreTableFeatures,
  Activity
>[] => {
  const { t } = useTranslation();

  return [
    {
      id: "member",
      header: () => t("activityLogs.table.columns.member"),
      cell: ({ row }) => (
        <ActivityLogMember discordId={row.original.discordId} />
      ),
    },
    {
      id: "event",
      header: () => t("activityLogs.table.columns.event"),
      cell: ({ row }) => <ActivityLogEvent type={row.original.type} />,
    },
    {
      id: "player",
      header: () => t("activityLogs.table.columns.player"),
      cell: ({ row }) => <ActivityLogActor activity={row.original} />,
    },
    {
      id: "source",
      header: () => t("activityLogs.table.columns.source"),
      cell: ({ row }) => <ActivityLogSource activity={row.original} />,
    },
    {
      id: "time",
      header: () => t("activityLogs.table.columns.time"),
      cell: ({ row }) => <ActivityLogTime createdAt={row.original.createdAt} />,
    },
    {
      id: ACTIVITY_LOGS_DETAILS_COLUMN_ID,
      header: () => (
        <span className="sr-only">{t("activityLogs.list.additionalData")}</span>
      ),
      cell: ({ row }) => <ActivityLogDetailsPopover activity={row.original} />,
    },
  ];
};
