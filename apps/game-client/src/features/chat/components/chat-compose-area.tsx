import { ChatInput } from "./chat-input";
import type { ReactNode } from "react";
import { Capability } from "@lootlog/schema/permissions";
import { useGuildsAllowing } from "@/hooks/api/use-guilds-allowing";
import { useChatStore } from "@/store/chat.store";

export function ChatComposeArea({
  guildId,
  ownGathering,
}: {
  guildId: string;
  ownGathering: ReactNode;
}) {
  const inputVisible = useChatStore((state) => state.inputVisible);

  const writeAccess = useGuildsAllowing(guildId ? [guildId] : [], [
    Capability.LOOTLOG_CHAT_WRITE,
  ]);

  const canWrite =
    !guildId ||
    writeAccess.allowed.has(guildId) ||
    writeAccess.pending.has(guildId);

  return (
    <div className="ll:shrink-0">
      {ownGathering}
      {inputVisible && canWrite && (
        <ChatInput
          variant="borderless"
          selectedGuildId={guildId || undefined}
        />
      )}
    </div>
  );
}
