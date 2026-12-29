import { WorkspaceListTile } from "@/components/common/workspace-list-tile";
import type {
  GuildNotificationRulesResponseDto,
  NotificationTargetResponseDto,
} from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import {
  Hash,
  MoreHorizontal,
  Pencil,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  getGuildNotificationOrphanedRuleCount,
  getGuildNotificationTargetLabel,
  notificationChannelState,
  getNotificationTriggerTranslationKey,
} from "../utils/notification-settings.utils";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { useDeleteNotificationTarget } from "./use-delete-notification-target";

type NotificationChannelRowProps = {
  target: NotificationTargetResponseDto;
  rules: GuildNotificationRulesResponseDto["items"];
  actionsDisabled: boolean;
  onEdit: (target: NotificationTargetResponseDto) => void;
};

export const NotificationChannelRow = ({
  target,
  rules,
  actionsDisabled,
  onEdit,
}: NotificationChannelRowProps) => {
  const { t } = useTranslation();
  const { handleDelete, isDeleting } = useDeleteNotificationTarget(target);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const isActionDisabled = actionsDisabled || isDeleting;
  const label = getGuildNotificationTargetLabel(target);

  const orphanedRuleCount = getGuildNotificationOrphanedRuleCount(
    target.id,
    rules,
  );

  const ruleNames = rules
    .filter((rule) =>
      rule.targets.some(({ target: { id } }) => id === target.id),
    )
    .map(
      (rule) =>
        rule.name ?? t(getNotificationTriggerTranslationKey(rule.triggerType)),
    );

  const state = notificationChannelState(target);

  const problem =
    state === "ready" ? undefined : t(`settings.notifications.states.${state}`);

  return (
    <>
      <WorkspaceListTile
        icon={Hash}
        title={label}
        onOpen={() => onEdit(target)}
        disabled={isActionDisabled}
        status={
          problem && (
            <span className="flex shrink-0 items-center gap-1 text-xs text-signal-timer">
              <TriangleAlert aria-hidden className="size-3.5" />
              {problem}
            </span>
          )
        }
        metadata={
          <>
            <span className="min-w-0 wrap-anywhere">
              {ruleNames.length
                ? t("settings.notifications.rows.usedBy", {
                    rules: ruleNames.join(", "),
                  })
                : t("settings.notifications.rows.unused")}
            </span>
            {target.externalId !== label && (
              <span
                className={
                  isActionDisabled
                    ? "wrap-anywhere"
                    : "ml-auto hidden md:inline"
                }
              >
                {t("settings.notifications.rows.channelId", {
                  id: target.externalId,
                })}
              </span>
            )}
          </>
        }
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label={t("settings.notifications.actions.moreNamed", {
                    name: label,
                  })}
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem
                disabled={isActionDisabled}
                onClick={() => onEdit(target)}
              >
                <Pencil />
                {t("settings.notifications.actions.editChannel")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={isActionDisabled}
                onClick={() => setIsConfirmingDelete(true)}
              >
                <Trash2 />
                {t("settings.notifications.actions.deleteChannel")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
      <ConfirmDialog
        open={isConfirmingDelete}
        onOpenChange={setIsConfirmingDelete}
        title={t("settings.notifications.deleteTargetDialog.title")}
        description={
          orphanedRuleCount > 0
            ? t(
                "settings.notifications.deleteTargetDialog.descriptionWithOrphanedRules",
                { name: label, count: orphanedRuleCount },
              )
            : t("settings.notifications.deleteTargetDialog.description", {
                name: label,
              })
        }
        confirmButtonLabel={t("settings.notifications.actions.delete")}
        cancelButtonLabel={t("settings.notifications.actions.cancel")}
        onConfirm={handleDelete}
      />
    </>
  );
};
