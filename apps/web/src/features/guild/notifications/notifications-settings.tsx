import { CreateButton } from "@/components/common/create-button";

import { GuildDiscordSyncNotice } from "@/components/common/guild-discord-sync-notice";
import { ResultsSurface } from "@/components/common/results-surface";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { SettingsListEmpty } from "@/components/common/settings-list-empty";
import { SettingsListError } from "@/components/common/settings-list-error";
import { ROUTES } from "@/config/routes";
import { Link } from "@tanstack/react-router";
import { BellRing, SearchX } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NotificationRuleGroups } from "./components/notification-rule-groups";
import { NotificationsInfoButton } from "./components/notifications-info-button";
import { NotificationRuleGroupsSkeleton } from "./notification-rule-groups-skeleton";
import { useNotificationsOverview } from "./use-notifications-overview";
import { getNotificationTriggerTranslationKey } from "./utils/notification-settings.utils";
import { normalizeSearchText } from "@lootlog/domain/text-fold";

export const NotificationsSettings = () => {
  const { t } = useTranslation();
  const overview = useNotificationsOverview();
  const [search, setSearch] = useState("");
  const { guildId, hasRequiredPermissions, limits } = overview;
  const normalizedSearch = normalizeSearchText(search);

  const rules = overview.rules.filter((rule) =>
    normalizeSearchText(
      rule.name ?? t(getNotificationTriggerTranslationKey(rule.triggerType)),
    ).includes(normalizedSearch),
  );

  const addRuleLabel = t("settings.notifications.actions.addRule");

  return (
    <>
      <h1 className="sr-only">{t("settings.notifications.title")}</h1>
      {!hasRequiredPermissions && (
        <div className="px-3 pb-3">
          <GuildDiscordSyncNotice sync={overview.sync} />
        </div>
      )}
      <ResultsSurface
        search={
          <KillStatsSearch
            value={search}
            placeholder={t("settings.notifications.ruleFilterPlaceholder")}
            onChange={setSearch}
          />
        }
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
        ) : overview.isLoading ? (
          <NotificationRuleGroupsSkeleton />
        ) : (
          <NotificationRuleGroups
            overview={overview}
            rules={rules}
            empty={
              normalizedSearch ? (
                <SettingsListEmpty
                  icon={SearchX}
                  title={t("settings.notifications.empty.filteredRules")}
                  description={t(
                    "settings.notifications.empty.filteredRulesDescription",
                  )}
                  action={<ClearFiltersButton onClear={() => setSearch("")} />}
                />
              ) : (
                <SettingsListEmpty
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
