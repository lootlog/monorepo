import { NotificationTriggerIcon } from "./notification-trigger-icon";
import { TileChevron } from "@/components/common/tile-chevron";
import { MetaItem } from "@/components/common/meta-item";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { NotificationJobsResponseDto } from "@lootlog/client/main";
import { Badge } from "@lootlog/ui/components/badge";
import { cn } from "cn";
import { Clock3, Send, TriangleAlert } from "lucide-react";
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
          "group/tile flex w-full items-center gap-3 py-3 text-left focus-ring-inset motion-reduce:transition-none",
          LIST_TILE_HOVER_CLASS,
          LIST_TILE_INSET_CLASS,
        )}
        onClick={() => openJobDetails(job)}
      >
        <NotificationTriggerIcon type={job.rule.triggerType} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="wrap-anywhere text-sm font-semibold">
              {job.rule.name ??
                t(getNotificationTriggerTranslationKey(job.rule.triggerType))}
            </span>
            <Badge
              {...getJobStatusBadgeProps(job.status)}
              size="sm"
              className="shrink-0"
            >
              {getJobStatusLabel(job.status, t)}
            </Badge>
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <MetaItem icon={Clock3}>
              {timestampToDate(job.updatedAt, DATE_TIME_WITH_SECONDS_FORMAT)}
            </MetaItem>
            <MetaItem icon={Send}>{getJobKindLabel(job.jobKind, t)}</MetaItem>
          </span>
          {job.lastError && (
            <MetaItem icon={TriangleAlert} className="min-w-0 text-destructive">
              <span className="min-w-0 truncate">
                {getJobErrorMessage(job.lastError, t)}
              </span>
            </MetaItem>
          )}
        </span>
        <TileChevron />
      </button>
    </div>
  );
}
