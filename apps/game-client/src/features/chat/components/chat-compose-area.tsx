import { ChatInput } from "./chat-input";
import type { ReactNode } from "react";
import { useChatStore } from "@/store/chat.store";

export function ChatComposeArea({
  guildId,
  ownGathering,
}: {
  guildId: string;
  ownGathering: ReactNode;
}) {
  const inputVisible = useChatStore((state) => state.inputVisible);

  return (
    <div className="ll:shrink-0">
      {ownGathering}
      {inputVisible && (
        <ChatInput
          variant="borderless"
          selectedGuildId={guildId || undefined}
        />
      )}
    </div>
  );
}
