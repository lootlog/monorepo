import type { GlobalChatMessage } from "@lootlog/schema/chat";
import type { GlobalChatChannel } from "@/store/global-chat.store";
import { useGlobalChatPreviewPlacement } from "../hooks/use-global-chat-preview-placement";
import { GlobalChatPreviewLine } from "./global-chat-preview-line";

export const GlobalChatPreviewStack = ({
  messages,
  channel,
  dismiss,
}: {
  messages: GlobalChatMessage[];
  channel: GlobalChatChannel;
  dismiss: (id: string) => void;
}) => {
  const placement = useGlobalChatPreviewPlacement();

  return (
    <div
      style={placement}
      className="ll-global-preview-text ll:flex ll:flex-col ll:gap-1 ll:text-right ll:text-[14px] ll:leading-[18px] ll:font-bold ll:text-white"
    >
      {messages.map((message) => (
        <GlobalChatPreviewLine
          key={message.id}
          message={message}
          channel={channel}
          onClose={() => dismiss(message.id)}
        />
      ))}
    </div>
  );
};
