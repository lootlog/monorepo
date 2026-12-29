import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import type { PaginatedActivitiesResponseDtoDataItem } from "@lootlog/client/activity";
import { Button } from "@lootlog/ui/components/button";
import { Dialog, DialogTrigger } from "@lootlog/ui/components/dialog";
import { isString } from "es-toolkit/compat";
import { useRef } from "react";
import { Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ActivityLogActor } from "./activity-log-actor";
import { ActivityLogMember } from "./activity-log-member";
import { ActivityLogSource } from "./activity-log-source";

type ActivityLogDetailsDialogProps = {
  activity: PaginatedActivitiesResponseDtoDataItem;
};

export const ActivityLogDetailsDialog = ({
  activity,
}: ActivityLogDetailsDialogProps) => {
  const { t } = useTranslation();
  const bodyRef = useRef<HTMLDivElement>(null);
  const event = t(`activityLogs.list.types.${activity.type}`);
  const time = timestampToDate(activity.createdAt, "dateTimeWithSeconds");

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={t("activityLogs.list.openDetails", { event, time })}
          >
            <Info aria-hidden="true" />
          </Button>
        }
      />
      <ScrollableDialogContent initialFocus={bodyRef}>
        <IconDialogHeader icon={Info} title={event} description={time} />
        <div
          ref={bodyRef}
          tabIndex={-1}
          className="min-h-0 overflow-y-auto outline-none"
        >
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-3 p-5 text-xs text-muted-foreground">
            <dt>{t("activityLogs.table.columns.member")}</dt>
            <dd className="text-foreground">
              <ActivityLogMember discordId={activity.discordId} expanded />
            </dd>
            {activity.actorSnapshot && (
              <>
                <dt>{t("activityLogs.table.columns.player")}</dt>
                <dd className="text-foreground">
                  <ActivityLogActor activity={activity} expanded />
                </dd>
              </>
            )}
            <dt>{t("activityLogs.table.columns.source")}</dt>
            <dd>
              <ActivityLogSource activity={activity} expanded />
            </dd>
          </dl>
          <dl className="space-y-3 border-t p-5 text-xs">
            <div>
              <dt className="mb-1 text-muted-foreground">
                {t("activityLogs.list.entryId")}
              </dt>
              <dd className="font-mono select-all">{activity.id}</dd>
            </div>
            {Object.entries(activity.details ?? {}).map(([key, value]) => (
              <div key={key}>
                <dt className="mb-1 text-muted-foreground">
                  {key === "sessionId" || key === "userAgent"
                    ? t(`activityLogs.list.${key}`)
                    : key}
                </dt>
                <dd className="font-mono whitespace-pre-wrap select-all">
                  {isString(value) ? value : JSON.stringify(value, null, 2)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </ScrollableDialogContent>
    </Dialog>
  );
};
