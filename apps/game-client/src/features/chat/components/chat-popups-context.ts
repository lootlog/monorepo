import type { TooltipHandle } from "@/components/ui/primitives/tooltip-handle";
import type {
  ChatMessageResponseDtoCharacterData as ChatCharacter,
  ChatMessageResponseDtoNpc as ChatNpc,
} from "@lootlog/client/main";
import { createContext, useContext } from "react";

export type ChatNpcTooltipPayload = {
  details: string;
  npc: ChatNpc;
  showAvatar: boolean;
};

type ChatPopups = {
  characterTooltip: TooltipHandle<ChatCharacter>;
  npcTooltip: TooltipHandle<ChatNpcTooltipPayload>;
};

export const ChatPopupsContext = createContext<ChatPopups | null>(null);

export const useChatPopups = () => {
  const popups = useContext(ChatPopupsContext);

  if (!popups) {
    throw new Error("useChatPopups requires ChatTranscriptPopups");
  }

  return popups;
};
