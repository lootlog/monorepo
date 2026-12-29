import { NotificationTriggerIcon } from "./notification-trigger-icon";
import { linkOptions } from "@tanstack/react-router";
import { WorkspaceListTile } from "@/components/common/workspace-list-tile";
import type {
  GuildNotificationRulesResponseDto,
  NotificationJobsResponseDto,
} from "@lootlog/client/main";
import { Badge } from "@lootlog/ui/components/badge";
import { cn } from "cn";
import { Hash, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { getJobErrorMessage } from "../utils/notification-settings.utils";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { NotificationJobCountdown } from "./notification-job-countdown";
import { NotificationRuleMenu } from "./notification-rule-menu";
import { NotificationLastDelivery } from "./notification-last-delivery";
import { useNotificationRuleActions } from "./use-notification-rule-actions";

type NotificationRuleRowProps = {
  rule: GuildNotificationRulesResponseDto["items"][number];
  actionsDisabled: boolean;
  nextJob: NotificationJobsResponseDto["pending"][number] | undefined;
  lastJob: NotificationJobsResponseDto["history"][number] | undefined;
  onCancelJob: (jobId: string) => Promise<void>;
};

export const NotificationRuleRow = ({
  rule,
  actionsDisabled,
  nextJob,
  lastJob,
  onCancelJob,
}: NotificationRuleRowProps) => {
  const {
    viewModel,
    t,
    targetLabels,
    isActionDisabled,
    hasTestableTargets,
    handleTriggerTest,
    handleRebuildJobs,
    guildId,
    handleDelete,
  } = useNotificationRuleActions({ rule, actionsDisabled });

  const [confirm, setConfirm] = useState<"delete" | "cancelJob" | null>(null);
  const hasInactiveTarget = rule.targets.some(({ target }) => !target.active);

  const editLink = linkOptions({
    to: "/$guildId/notifications/$ruleId",
    params: { guildId: guildId ?? "", ruleId: String(rule.id) },
  });

  return (
    <>
      <WorkspaceListTile
        link={editLink}
        title={viewModel.displayName}
        icon={<NotificationTriggerIcon type={rule.triggerType} />}
        status={
          !rule.enabled && (
            <Badge variant="outline" size="sm" className="shrink-0">
              {viewModel.enabledLabel}
            </Badge>
          )
        }
        metadata={
          <>
            <span className="wrap-anywhere text-pretty">
              {viewModel.summary.join(" · ")}
            </span>
            <span
              title={
                hasInactiveTarget
                  ? t("settings.notifications.inactiveTargetsWarning")
                  : undefined
              }
              className={cn(
                "flex min-w-0 items-center gap-1",
                hasInactiveTarget && "text-signal-timer",
              )}
            >
              {hasInactiveTarget ? (
                <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
              ) : (
                <Hash aria-hidden className="size-3.5 shrink-0" />
              )}
              <span className="sr-only">
                {t("settings.notifications.sections.targets")}:{" "}
              </span>
              <span className="min-w-0 wrap-anywhere">
                {targetLabels.join(", ")}
              </span>
            </span>
          </>
        }
        summary={
          lastJob || nextJob ? (
            <span className="flex min-w-0 flex-col gap-0.5 @max-[62rem]/tile:ml-12 @min-[62rem]/tile:items-end">
              {lastJob && <NotificationLastDelivery job={lastJob} />}
              {nextJob && (
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 wrap-anywhere">
                  <span className="text-xs text-muted-foreground">
                    {t("settings.notifications.rows.nextDelivery")}
                  </span>
                  <NotificationJobCountdown
                    scheduledFor={nextJob.scheduledFor}
                  />
                  {nextJob.blockedReason && (
                    <span className="text-xs text-signal-timer">
                      {getJobErrorMessage(nextJob.blockedReason, t)}
                    </span>
                  )}
                </span>
              )}
            </span>
          ) : undefined
        }
        actions={
          <NotificationRuleMenu
            rule={rule}
            displayName={viewModel.displayName}
            editLink={editLink}
            isActionDisabled={isActionDisabled}
            hasTestableTargets={hasTestableTargets}
            hasNextJob={nextJob !== undefined}
            onTriggerTest={() => void handleTriggerTest()}
            onRebuildJobs={() => void handleRebuildJobs()}
            onCancelNextJob={() => setConfirm("cancelJob")}
            onDelete={() => setConfirm("delete")}
          />
        }
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={t("settings.notifications.deleteRuleDialog.title")}
        description={t("settings.notifications.deleteRuleDialog.description", {
          name: viewModel.displayName,
        })}
        confirmButtonLabel={t("settings.notifications.actions.delete")}
        cancelButtonLabel={t("settings.notifications.actions.cancel")}
        onConfirm={handleDelete}
      />
      {nextJob && (
        <ConfirmDialog
          open={confirm === "cancelJob"}
          onOpenChange={(open) => !open && setConfirm(null)}
          title={t("settings.notifications.cancelJobDialog.title")}
          description={t("settings.notifications.cancelJobDialog.description", {
            name: viewModel.displayName,
          })}
          confirmButtonLabel={t("settings.notifications.actions.cancelPending")}
          cancelButtonLabel={t("settings.notifications.actions.cancel")}
          onConfirm={() => onCancelJob(nextJob.id)}
        />
      )}
    </>
  );
};
