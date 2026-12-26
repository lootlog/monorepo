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
import { cn } from "cn";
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
    <div data-list-tile className={LIST_TILE_RULE_CLASS}>
      <div
        className={cn(
          "flex items-center",
          LIST_TILE_HOVER_CLASS,
          problem && "bg-signal-timer/[0.06] hover:bg-signal-timer/10",
        )}
      >
        <button
          type="button"
          disabled={isActionDisabled}
          onClick={() => onEdit(target)}
          className={cn(
            getListTileLinkClassName(true),
            "max-md:flex-col max-md:items-start max-md:gap-0.5 text-left disabled:cursor-not-allowed",
          )}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 max-md:hidden">
            <Hash aria-hidden className="size-4 text-primary" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className={WORKSPACE_LIST_TITLE_CLASS}>{label}</span>
              {problem && (
                <span className="flex shrink-0 items-center gap-1 text-xs text-signal-timer">
                  <TriangleAlert aria-hidden className="size-3.5" />
                  {problem}
                </span>
              )}
            </span>
            <span className={cn(WORKSPACE_LIST_META_CLASS, "wrap-anywhere")}>
              {ruleNames.length > 0
                ? t("settings.notifications.rows.usedBy", {
                    rules: ruleNames.join(", "),
                  })
                : t("settings.notifications.rows.unused")}
            </span>
          </span>
          <span
            className={cn(
              WORKSPACE_LIST_META_CLASS,
              "wrap-anywhere tabular-nums",
            )}
          >
            {t(`settings.notifications.targetTypes.${target.targetType}`)}
            {target.externalId !== label && ` · ${target.externalId}`}
          </span>
        </button>
        <div className={LIST_TILE_ACTIONS_CLASS}>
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
        </div>
      </div>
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
    </div>
  );
};
