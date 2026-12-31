import { ListGroupHeading } from "@lootlog/ui/components/list-group-heading";
import { LIST_BAND_HEADING_CLASS } from "@lootlog/ui/lib/list-tile";
import { SUPPORTED_GUILD_NOTIFICATION_TRIGGER_TYPES } from "../utils/notification-settings.utils";
import { groupBy } from "es-toolkit";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { NotificationRulesOverview } from "../use-notifications-overview";
import { NotificationRuleRow } from "./notification-rule-row";
import { useCancelNotificationJob } from "./use-cancel-notification-job";

type NotificationRuleGroupsProps = {
  overview: NotificationRulesOverview;
  rules: NotificationRulesOverview["rules"];
  empty: ReactNode;
};

export const NotificationRuleGroups = ({
  overview,
  rules,
  empty,
}: NotificationRuleGroupsProps) => {
  const { t } = useTranslation();
  const { cancelJob } = useCancelNotificationJob();
  const groups = groupBy(rules, (rule) => rule.triggerType);

  if (rules.length === 0) return empty;

  return SUPPORTED_GUILD_NOTIFICATION_TRIGGER_TYPES.flatMap((type) => {
    const groupRules = groups[type] ?? [];

    if (groupRules.length === 0) return [];

    return (
      <section key={type} aria-labelledby={`notification-rules-${type}`}>
        <ListGroupHeading
          id={`notification-rules-${type}`}
          count={groupRules.length}
          className={LIST_BAND_HEADING_CLASS}
        >
          {t(`settings.notifications.groups.${type}`)}
        </ListGroupHeading>
        {groupRules.map((rule) => (
          <NotificationRuleRow
            key={rule.id}
            rule={rule}
            actionsDisabled={!overview.hasRequiredPermissions}
            nextJob={overview.getNextJob(rule.id)}
            lastJob={overview.getLastJob(rule.id)}
            onCancelJob={cancelJob}
          />
        ))}
      </section>
    );
  });
};
