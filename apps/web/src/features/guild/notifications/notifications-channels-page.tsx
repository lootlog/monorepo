import { useFilteredListSurface } from "@/components/common/use-filtered-list-surface";
import { CreateButton } from "@/components/common/create-button";

import { NotificationPermissionsNotice } from "./notification-permissions-notice";
import { ResultsSurface } from "@/components/common/results-surface";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { SettingsListEmpty } from "@/components/common/settings-list-empty";
import { SettingsListError } from "@/components/common/settings-list-error";
import type { NotificationTargetResponseDto } from "@lootlog/client/main";
import { Hash, SearchX } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NotificationChannelRow } from "./components/notification-channel-row";
import { NotificationTargetDialog } from "./components/notification-target-dialog";
import { NotificationsInfoButton } from "./components/notifications-info-button";
import { NotificationChannelRowsSkeleton } from "./notification-channel-rows-skeleton";
import { useNotificationsOverview } from "./use-notifications-overview";
import {
  notificationChannelState,
  getGuildNotificationTargetLabel,
} from "./utils/notification-settings.utils";

export const NotificationsChannelsPage = () => {
  const { t } = useTranslation();
  const overview = useNotificationsOverview();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const [editedTarget, setEditedTarget] =
    useState<NotificationTargetResponseDto>();

  const { hasRequiredPermissions, targets } = overview;

  const {
    visible: channels,
    filtered,
    clear,
    surface,
  } = useFilteredListSurface({
    items: targets,
    searchLabel: t("settings.notifications.channelFilterPlaceholder"),
    searchText: (target) =>
      [getGuildNotificationTargetLabel(target), target.externalId].join(" "),
    group: notificationChannelState,
    describe: (key) => t(`settings.notifications.states.${key}`),
    filterLabel: t("settings.notifications.statusFilter"),
  });

  const renderChannels = () => {
    if (overview.targetsLoad.isError) {
      return (
        <SettingsListError
          title={t("settings.notifications.empty.loadError")}
          isRetrying={overview.targetsLoad.isRetrying}
          onRetry={overview.targetsLoad.retry}
        />
      );
    }

    if (overview.targetsLoad.isLoading)
      return <NotificationChannelRowsSkeleton />;

    if (channels.length === 0) {
      return filtered ? (
        <SettingsListEmpty
          scene="search"
          icon={SearchX}
          title={t("settings.notifications.empty.filteredTargets")}
          description={t(
            "settings.notifications.empty.filteredTargetsDescription",
          )}
          action={<ClearFiltersButton onClear={clear} />}
        />
      ) : (
        <SettingsListEmpty
          scene="bell"
          icon={Hash}
          title={t("settings.notifications.empty.targets")}
          description={t("settings.notifications.empty.targetsDescription")}
        />
      );
    }

    return channels.map((target) => (
      <NotificationChannelRow
        key={target.id}
        target={target}
        rules={overview.rules}
        actionsDisabled={!hasRequiredPermissions}
        onEdit={setEditedTarget}
      />
    ));
  };

  return (
    <>
      <h1 className="sr-only">{t("settings.notifications.tabs.channels")}</h1>
      <NotificationPermissionsNotice sync={overview.sync} />
      <ResultsSurface
        {...surface}
        filtersLabel={t("settings.notifications.channelFilterLabel")}
        createAction={
          <>
            <NotificationsInfoButton />
            <CreateButton
              toolbar
              disabled={!hasRequiredPermissions || overview.targetsLoad.isError}
              onClick={() => setIsCreateOpen(true)}
            >
              {t("settings.notifications.actions.addTargetShort")}
            </CreateButton>
          </>
        }
      >
        {renderChannels()}
      </ResultsSurface>

      <NotificationTargetDialog
        open={isCreateOpen}
        mode="create"
        existingTargets={targets}
        onOpenChange={setIsCreateOpen}
      />
      <NotificationTargetDialog
        open={editedTarget !== undefined}
        mode="edit"
        target={editedTarget}
        existingTargets={targets}
        onOpenChange={(open) => {
          if (!open) setEditedTarget(undefined);
        }}
      />
    </>
  );
};
