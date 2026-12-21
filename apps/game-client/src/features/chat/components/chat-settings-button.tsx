import { useWindowsStore } from "@/store/windows.store";
import { Settings } from "lucide-react";
import { getFixedT } from "@/i18n/translation";
import { IconButton } from "@/components/ui/icon-button";

const t = getFixedT("chat");

export const ChatSettingsButton = () => {
  const openAndFocus = useWindowsStore((state) => state.openAndFocus);

  return (
    <IconButton
      label={t("actions.openSettings")}
      onClick={() =>
        openAndFocus("settings", {
          activeTab: "chat",
          activeSubsection: "chat-appearance",
        })
      }
    >
      <Settings size={14} aria-hidden="true" />
    </IconButton>
  );
};
