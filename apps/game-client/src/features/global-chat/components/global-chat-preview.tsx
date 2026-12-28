import { useGlobalChatSync } from "../hooks/use-global-chat-sync";
import { GlobalChatPreviewCard } from "./global-chat-preview-card";

export const GlobalChatPreview = () => {
  const { messages, channel, dismiss } = useGlobalChatSync();

  return messages.length && channel !== undefined ? (
    <GlobalChatPreviewCard
      messages={messages}
      channel={channel}
      dismiss={dismiss}
    />
  ) : null;
};
