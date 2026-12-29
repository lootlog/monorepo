import { useFilteredListSurface } from "@/components/common/use-filtered-list-surface";
import { CreateButton } from "@/components/common/create-button";

import { NotificationPermissionsNotice } from "./notification-permissions-notice";
import { ResultsSurface } from "@/components/common/results-surface";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { SettingsListEmpty } from "@/components/common/settings-list-empty";
import { SettingsListError } from "@/components/common/settings-list-error";
import { ROUTES } from "@/config/routes";
import { Link } from "@tanstack/react-router";
import { BellRing, SearchX } from "lucide-react";

import { useTranslation } from "react-i18next";
import { NotificationRuleGroups } from "./components/notification-rule-groups";
import { NotificationsInfoButton } from "./components/notifications-info-button";
import { NotificationRuleGroupsSkeleton } from "./notification-rule-groups-skeleton";
import { useNotificationsOverview } from "./use-notifications-overview";
import {
  getNotificationTriggerTranslationKey,
  getGuildNotificationTargetLabel,
} from "./utils/notification-settings.utils";

export const NotificationsSettings = () => {
  const { t } = useTranslation();
  const overview = useNotificationsOverview();
  const { guildId, hasRequiredPermissions, limits } = overview;

  const {
    visible: rules,
    filtered,
    clear,
    surface,
  } = useFilteredListSurface({
    items: overview.rules,
    searchLabel: t("settings.notifications.ruleFilterPlaceholder"),
    searchText: (rule) =>
      [
        rule.name,
        t(`settings.notifications.groups.${rule.triggerType}`, {
          defaultValue: "",
        }),
        t(getNotificationTriggerTranslationKey(rule.triggerType)),
        ...rule.targets.map(({ target }) =>
          getGuildNotificationTargetLabel(target),
        ),
      ].join(" "),
    group: (rule) => (rule.enabled ? "enabled" : "disabled"),
    describe: (key) => t(`settings.notifications.states.${key}`),
    filterLabel: t("settings.notifications.statusFilter"),
  });

  const addRuleLabel = t("settings.notifications.actions.addRule");

  return (
    <>
      <h1 className="sr-only">{t("settings.notifications.title")}</h1>
      <NotificationPermissionsNotice sync={overview.sync} />
      <ResultsSurface
        {...surface}
        toolbarMeta={
          limits && (
            <span className="text-xs text-muted-foreground tabular-nums">
              <span className="md:hidden" aria-hidden="true">
                {t("settings.notifications.ruleLimitShort", {
                  count: limits.ruleCount,
                  limit: limits.ruleLimit,
                })}
              </span>
              <span className="max-md:sr-only">
                {t("settings.notifications.ruleLimitUsage", {
                  count: limits.ruleCount,
                  limit: limits.ruleLimit,
                })}
              </span>
            </span>
          )
        }
        filtersLabel={t("settings.notifications.ruleFilterLabel")}
        createAction={
          <>
            <NotificationsInfoButton />
            {hasRequiredPermissions &&
            !overview.rulesLoad.isError &&
            !overview.isRuleLimitReached ? (
              <CreateButton
                toolbar
                render={
                  <Link to={ROUTES.guild.notifications.create(guildId)} />
                }
                nativeButton={false}
              >
                {addRuleLabel}
              </CreateButton>
            ) : (
              <CreateButton toolbar disabled>
                {addRuleLabel}
              </CreateButton>
            )}
          </>
        }
      >
        {overview.rulesLoad.isError ? (
          <SettingsListError
            title={t("settings.notifications.empty.loadError")}
            isRetrying={overview.rulesLoad.isRetrying}
            onRetry={overview.rulesLoad.retry}
          />
        ) : overview.rulesLoad.isLoading ? (
          <NotificationRuleGroupsSkeleton />
        ) : (
          <NotificationRuleGroups
            overview={overview}
            rules={rules}
            empty={
              filtered ? (
                <SettingsListEmpty
                  scene="search"
                  icon={SearchX}
                  title={t("settings.notifications.empty.filteredRules")}
                  description={t(
                    "settings.notifications.empty.filteredRulesDescription",
                  )}
                  action={<ClearFiltersButton onClear={clear} />}
                />
              ) : (
                <SettingsListEmpty
                  scene="bell"
                  icon={BellRing}
                  title={t("settings.notifications.empty.rules")}
                  description={t(
                    "settings.notifications.empty.rulesDescription",
                  )}
                />
              )
            }
          />
        )}
      </ResultsSurface>
    </>
  );
};
