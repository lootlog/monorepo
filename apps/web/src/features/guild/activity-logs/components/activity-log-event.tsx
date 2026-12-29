import type { PaginatedActivitiesResponseDtoDataItem } from "@lootlog/client/activity";
import { cn } from "cn";
import { LogIn, LogOut } from "lucide-react";
import { useTranslation } from "react-i18next";

const EVENT_PRESENTATION = {
  CONNECT_EVENT: {
    icon: LogIn,
    className: "text-signal-ready",
  },
  DISCONNECT_EVENT: {
    icon: LogOut,
    className: "text-muted-foreground",
  },
} as const;

type ActivityLogEventProps = {
  type: PaginatedActivitiesResponseDtoDataItem["type"];
};

export const ActivityLogEvent = ({ type }: ActivityLogEventProps) => {
  const { t } = useTranslation();
  const { icon: Icon, className } = EVENT_PRESENTATION[type];

  return (
    <span className="flex shrink-0 items-center gap-1.5 xl:gap-2">
      <Icon
        data-activity-event={type}
        className={cn("size-4 shrink-0", className)}
        aria-hidden="true"
      />
      <span className="truncate text-xs xl:text-sm">
        {t(`activityLogs.list.types.${type}`)}
      </span>
    </span>
  );
};
