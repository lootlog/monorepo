import { NotificationTriggerIcon } from "./notification-trigger-icon";
import { TileChevron } from "@/components/common/tile-chevron";
import { MetaItem } from "@/components/common/meta-item";
import {
  WORKSPACE_LIST_ROW_CLASS,
  WORKSPACE_LIST_TITLE_CLASS,
  WORKSPACE_LIST_META_CLASS,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { NotificationJobsResponseDto } from "@lootlog/client/main";
import { Badge } from "@lootlog/ui/components/badge";
import { cn } from "cn";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DATE_TIME_WITH_SECONDS_FORMAT,
  timestampToDate,
} from "@/utils/date/parse-timestamp-to-date";
import {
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
    <div data-list-tile className={LIST_TILE_RULE_CLASS}>
      <button
        type="button"
        className={cn(
          "group/tile flex w-full items-center text-left focus-ring-inset",
          LIST_TILE_HOVER_CLASS,
          WORKSPACE_LIST_ROW_CLASS,
        )}
        onClick={() => openJobDetails(job)}
      >
        <NotificationTriggerIcon type={job.rule.triggerType} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={WORKSPACE_LIST_TITLE_CLASS}>
            {job.rule.name ??
              t(getNotificationTriggerTranslationKey(job.rule.triggerType))}
          </span>
          <span
            className={cn(
              "flex min-w-0 flex-wrap items-baseline gap-x-3",
              WORKSPACE_LIST_META_CLASS,
            )}
          >
            <time className="tabular-nums" dateTime={job.updatedAt}>
              {timestampToDate(job.updatedAt, DATE_TIME_WITH_SECONDS_FORMAT)}
            </time>
            <span>{getJobKindLabel(job.jobKind, t)}</span>
          </span>
          {job.lastError && (
            <MetaItem icon={TriangleAlert} className="min-w-0 text-destructive">
              <span className="min-w-0 truncate">
                {getJobErrorMessage(job.lastError, t)}
              </span>
            </MetaItem>
          )}
        </span>
        <Badge
          {...getJobStatusBadgeProps(job.status)}
          size="sm"
          className="shrink-0"
        >
          {getJobStatusLabel(job.status, t)}
        </Badge>
        <TileChevron />
      </button>
    </div>
  );
}
