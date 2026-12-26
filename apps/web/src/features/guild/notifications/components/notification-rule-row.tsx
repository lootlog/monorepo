import { NotificationTriggerIcon } from "./notification-trigger-icon";
import { ROUTES } from "@/config/routes";
import {
  getListTileLinkClassName,
  LIST_TILE_ACTIONS_CLASS,
  LIST_TILE_RULE_CLASS,
  WORKSPACE_LIST_TITLE_CLASS,
  WORKSPACE_LIST_META_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type {
  GuildNotificationRulesResponseDto,
  NotificationJobsResponseDto,
} from "@lootlog/client/main";
import { Badge } from "@lootlog/ui/components/badge";
import { Link } from "@tanstack/react-router";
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

  const editLink = ROUTES.guild.notifications.rule(
    guildId ?? "",
    String(rule.id),
  );

  return (
    <div data-list-tile className={LIST_TILE_RULE_CLASS}>
      <div className={cn("flex items-center", LIST_TILE_HOVER_CLASS)}>
        <Link
          to={editLink}
          className={cn(
            getListTileLinkClassName(true),
            "max-xl:flex-col max-xl:items-start max-xl:gap-0.5",
          )}
        >
          <span className="max-xl:hidden">
            <NotificationTriggerIcon type={rule.triggerType} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span
                className={cn(
                  "min-w-0",
                  WORKSPACE_LIST_TITLE_CLASS,
                  !rule.enabled && "text-muted-foreground",
                )}
              >
                {viewModel.displayName}
              </span>
              {!rule.enabled && (
                <Badge variant="outline" size="sm" className="shrink-0">
                  {viewModel.enabledLabel}
                </Badge>
              )}
            </span>
            <span
              className={cn(
                WORKSPACE_LIST_META_CLASS,
                "flex min-w-0 flex-wrap items-baseline gap-x-3",
              )}
            >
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
            </span>
          </span>
          {(lastJob || nextJob) && (
            <span className="flex min-w-0 flex-col gap-0.5 xl:max-w-72 xl:items-end">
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
          )}
        </Link>
        <div className={LIST_TILE_ACTIONS_CLASS}>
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
        </div>
      </div>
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
    </div>
  );
};
