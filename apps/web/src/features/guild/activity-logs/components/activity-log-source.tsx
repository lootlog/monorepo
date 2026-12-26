import type { PaginatedActivitiesResponseDtoDataItem as Activity } from "@lootlog/client/activity";
import { upperFirst } from "es-toolkit";
import { Gamepad2, Monitor } from "lucide-react";
import { useTranslation } from "react-i18next";

const sourceIcons = { GAME: Gamepad2, WEB_APP: Monitor };

export function ActivityLogSource({
  activity,
  expanded = false,
}: {
  activity: Activity;
  expanded?: boolean;
}) {
  const { t } = useTranslation();
  const world = activity.world && upperFirst(activity.world);
  const Icon = sourceIcons[activity.source];

  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span
        className={expanded ? "wrap-anywhere" : "truncate"}
        title={world ?? undefined}
      >
        {t(`activityLogs.list.sources.${activity.source}`)}
        {world && ` · ${world}`}
      </span>
    </span>
  );
}
