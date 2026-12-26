import type { PaginatedActivitiesResponseDtoDataItem as Activity } from "@lootlog/client/activity";
import { upperFirst } from "es-toolkit";
import { Gamepad2, Monitor } from "lucide-react";
import { useTranslation } from "react-i18next";

const sourceIcons = { GAME: Gamepad2, WEB_APP: Monitor };

export function ActivityLogSource({ activity }: { activity: Activity }) {
  const { t } = useTranslation();
  const Icon = sourceIcons[activity.source];

  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">
        {t(`activityLogs.list.sources.${activity.source}`)}
        {activity.world && ` · ${upperFirst(activity.world)}`}
      </span>
    </span>
  );
}
