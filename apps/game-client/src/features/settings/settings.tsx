import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { SettingsSaveStatus } from "@/features/settings/components/shared/settings-save-status";
import { SettingsTabs } from "@/features/settings/components/settings-tabs";
import { useWindowOpen } from "@/hooks/ui/use-window-open";
import { useWindowsStore } from "@/store/windows.store";
import { useTranslation } from "@/i18n/translation";

export const Settings = () => {
  const open = useWindowOpen("settings");
  const setOpen = useWindowsStore((state) => state.setOpen);
  const { t } = useTranslation();

  return (
    <DraggableWindow
      isOpen={open}
      id="settings"
      title={t("settings.window.title")}
      onClose={() => setOpen("settings", false)}
      actions=<SettingsSaveStatus />
      variant="default"
      minHeight={440}
      minWidth={420}
    >
      <SettingsTabs />
    </DraggableWindow>
  );
};
