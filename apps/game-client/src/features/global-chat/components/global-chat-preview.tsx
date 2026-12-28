import { useGlobalChatSync } from "../hooks/use-global-chat-sync";
import { GlobalChatPreviewStack } from "./global-chat-preview-stack";

export const GlobalChatPreview = () => {
  const { messages, channel, dismiss } = useGlobalChatSync();

  return messages.length && channel !== undefined ? (
    <GlobalChatPreviewStack
      messages={messages}
      channel={channel}
      dismiss={dismiss}
    />
  ) : null;
};
