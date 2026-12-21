import { createTooltipHandle } from "@/components/ui/primitives/tooltip-handle";
import { SharedContextMenu } from "@/components/common/shared-context-menu";
import { Tooltip, TooltipContent } from "@/components/ui/tooltip";
import type { ChatMessageResponseDtoCharacterData as ChatCharacter } from "@lootlog/client/main";
import { useState, type ReactElement } from "react";
import { ChatCharacterTooltipContent } from "./chat-character-tooltip-content";
import { ChatNpcTooltipContent } from "./chat-npc-tooltip-content";
import {
  ChatPopupsContext,
  type ChatNpcTooltipPayload,
} from "./chat-popups-context";

type ChatTranscriptPopupsProps = {
  children: ReactElement;
};

export const ChatTranscriptPopups = ({
  children,
}: ChatTranscriptPopupsProps) => {
  const [popups] = useState(() => ({
    characterTooltip: createTooltipHandle<ChatCharacter>(),
    npcTooltip: createTooltipHandle<ChatNpcTooltipPayload>(),
  }));

  return (
    <ChatPopupsContext.Provider value={popups}>
      <SharedContextMenu>{children}</SharedContextMenu>

      <Tooltip handle={popups.characterTooltip}>
        {({ payload }) =>
          payload ? (
            <TooltipContent className="ll:px-2 ll:py-1.5">
              <ChatCharacterTooltipContent character={payload} />
            </TooltipContent>
          ) : null
        }
      </Tooltip>

      <Tooltip handle={popups.npcTooltip}>
        {({ payload }) =>
          payload ? (
            <TooltipContent className="ll:px-2 ll:py-1.5">
              <ChatNpcTooltipContent {...payload} />
            </TooltipContent>
          ) : null
        }
      </Tooltip>
    </ChatPopupsContext.Provider>
  );
};
