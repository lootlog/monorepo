import type { GuildNotificationRulesResponseDto } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { Link, type LinkOptions } from "@tanstack/react-router";
import {
  Ban,
  FlaskConical,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DATE_TIME_WITH_SECONDS_FORMAT,
  timestampToDate,
} from "@/utils/date/parse-timestamp-to-date";

type NotificationRuleMenuProps = {
  rule: GuildNotificationRulesResponseDto["items"][number];
  displayName: string;
  editLink: LinkOptions;
  isActionDisabled: boolean;
  hasTestableTargets: boolean;
  hasNextJob: boolean;
  onTriggerTest: () => void;
  onRebuildJobs: () => void;
  onCancelNextJob: () => void;
  onDelete: () => void;
};

export const NotificationRuleMenu = ({
  rule,
  displayName,
  editLink,
  isActionDisabled,
  hasTestableTargets,
  hasNextJob,
  onTriggerTest,
  onRebuildJobs,
  onCancelNextJob,
  onDelete,
}: NotificationRuleMenuProps) => {
  const { t } = useTranslation();
  const cannotRun = isActionDisabled || !rule.enabled;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={t("settings.notifications.actions.moreNamed", {
              name: displayName,
            })}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem render={<Link {...editLink} />}>
          <Pencil />
          {t("settings.notifications.actions.editRule")}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={
            cannotRun || !hasTestableTargets || rule.testTrigger.remaining === 0
          }
          onClick={onTriggerTest}
        >
          <FlaskConical />
          <span className="flex flex-1 flex-col">
            {t("settings.notifications.actions.sendTest")}
            {rule.testTrigger.nextAvailableAt && (
              <span className="text-xs text-muted-foreground">
                {t("settings.notifications.testTriggerNextAvailable", {
                  date: timestampToDate(
                    rule.testTrigger.nextAvailableAt,
                    DATE_TIME_WITH_SECONDS_FORMAT,
                  ),
                })}
              </span>
            )}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {rule.testTrigger.used}/{rule.testTrigger.limit}
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem disabled={cannotRun} onClick={onRebuildJobs}>
          <RefreshCw />
          {t("settings.notifications.actions.rescheduleJobs")}
        </DropdownMenuItem>
        {hasNextJob && (
          <DropdownMenuItem
            disabled={isActionDisabled}
            onClick={onCancelNextJob}
          >
            <Ban />
            {t("settings.notifications.actions.cancelNextJob")}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={isActionDisabled}
          onClick={onDelete}
        >
          <Trash2 />
          {t("settings.notifications.actions.deleteRule")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
