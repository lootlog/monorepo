import { NotificationTriggerIcon } from "./notification-trigger-icon";
import { WorkspaceListTile } from "@/components/common/workspace-list-tile";
import type { NotificationJobsResponseDto } from "@lootlog/client/main";
import { Badge } from "@lootlog/ui/components/badge";
import { Hash, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DATE_TIME_WITH_SECONDS_FORMAT,
  timestampToDate,
} from "@/utils/date/parse-timestamp-to-date";
import {
  getGuildNotificationTargetLabel,
  getJobErrorMessage,
  getJobKindLabel,
  getJobStatusBadgeProps,
  getJobStatusLabel,
  getNotificationTriggerTranslationKey,
} from "../utils/notification-settings.utils";

type Job = NotificationJobsResponseDto["history"][number];

export function NotificationHistoryRow({
  job,
  openJobDetails,
}: {
  job: Job;
  openJobDetails: (job: Job) => void;
}) {
  const { t } = useTranslation();

  return (
    <WorkspaceListTile
      icon={<NotificationTriggerIcon type={job.rule.triggerType} />}
      title={
        job.rule.name ??
        t(getNotificationTriggerTranslationKey(job.rule.triggerType))
      }
      onOpen={() => openJobDetails(job)}
      status={
        <Badge
          {...getJobStatusBadgeProps(job.status)}
          size="sm"
          className="shrink-0"
        >
          {getJobStatusLabel(job.status, t)}
        </Badge>
      }
      metadata={
        <>
          <time className="tabular-nums" dateTime={job.updatedAt}>
            {timestampToDate(job.updatedAt, DATE_TIME_WITH_SECONDS_FORMAT)}
          </time>
          <span className="flex min-w-0 items-center gap-1 wrap-anywhere">
            <Hash aria-hidden className="size-3.5 shrink-0" />
            {getGuildNotificationTargetLabel(job.target)}
          </span>
          <span>{getJobKindLabel(job.jobKind, t)}</span>
        </>
      }
    >
      {job.lastError && (
        <span className="flex items-start gap-1.5 text-xs text-destructive">
          <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
          <span className="min-w-0 wrap-anywhere">
            {getJobErrorMessage(job.lastError, t)}
          </span>
        </span>
      )}
    </WorkspaceListTile>
  );
}
