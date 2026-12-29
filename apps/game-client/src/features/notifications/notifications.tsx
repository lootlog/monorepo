import { useAutoHeightWindow } from "@/components/draggable-window/use-auto-height-window";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { NotificationsList } from "@/features/notifications/components/notifications-list";
import { useNotifications } from "@/features/notifications/hooks/use-notifications";
import { useVisibleNotifications } from "@/features/notifications/hooks/use-visible-notifications";
import { useNotificationsStore } from "@/store/notifications.store";
import { useWindowsStore } from "@/store/windows.store";
import { getFixedT } from "@/i18n/translation";
import { useNpcTypeColors } from "@/lib/settings-persistence/use-appearance-settings";

const t = getFixedT("notifications");

export const Notifications = () => {
  const { npcTypeColors } = useNpcTypeColors();
  useNotifications();
  const open = useWindowsStore((state) => state.notifications.open);

  const autoHeightProps = useAutoHeightWindow("notifications");
  const setOpen = useWindowsStore((state) => state.setOpen);

  const clearNotifications = useNotificationsStore(
    (state) => state.clearNotifications,
  );

  const { notifications: filteredNotifications, settings } =
    useVisibleNotifications();

  const handleClose = () => {
    setOpen("notifications", false);
    clearNotifications();
  };

  return (
    <DraggableWindow
      isOpen={open && filteredNotifications.length > 0}
      {...autoHeightProps}
      title={t("window.title")}
      onClose={handleClose}
      contentClassName="ll:-mx-1 ll:-mb-1"
      resizable
      minHeight={64}
      maxHeight={600}
      minWidth={242}
    >
      <NotificationsList
        npcTypeColors={npcTypeColors}
        notifications={filteredNotifications}
        settings={settings}
      />
    </DraggableWindow>
  );
};
