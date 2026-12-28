import { useLayoutEffect } from "react";
import { getFixedT } from "@/i18n/translation";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { useWindowOpen } from "@/hooks/ui/use-window-open";
import { useGlobalChatStore } from "@/store/global-chat.store";
import { useWindowsStore } from "@/store/windows.store";
import { GlobalChatContent } from "./components/global-chat-content";
import { GlobalChatOnline } from "./components/global-chat-online";

const t = getFixedT("globalChat");

export const GlobalChat = () => {
  const open = useWindowOpen("global-chat");
  const setOpen = useWindowsStore((state) => state.setOpen);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- cancels pending input focus when the window closes before the channel loads
  useLayoutEffect(() => {
    if (!open && useGlobalChatStore.getState().replyChannel !== null) {
      useGlobalChatStore.setState({ replyChannel: null });
    }
  }, [open]);

  return (
    <DraggableWindow
      isOpen={open}
      id="global-chat"
      title={t("window.title")}
      onClose={() => setOpen("global-chat", false)}
      actions=<GlobalChatOnline />
      contentClassName="ll:-mx-1 ll:-mb-1"
      minHeight={180}
      minWidth={242}
    >
      <GlobalChatContent />
    </DraggableWindow>
  );
};
