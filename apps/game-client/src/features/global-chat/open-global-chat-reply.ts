import {
  useGlobalChatStore,
  type GlobalChatChannel,
} from "@/store/global-chat.store";
import { useWindowsStore } from "@/store/windows.store";

export const openGlobalChatReply = (channel: GlobalChatChannel) => {
  useGlobalChatStore.setState({ replyChannel: channel });
  useWindowsStore.getState().openAndFocus("global-chat");
};
