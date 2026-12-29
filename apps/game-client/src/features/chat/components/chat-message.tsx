import { getMemberColorHex } from "@/utils/member-color";
import { cn } from "cn";
import type { FC } from "react";
import { MessageType } from "@/api/chat.api";
import type {
  ChatMessageResponseDto as ChatMessageType,
  MemberSummaryResponseDto as GuildMember,
} from "@lootlog/client/main";

import type { ChatAppearanceSettings } from "@lootlog/schema/chat-appearance";
import { openContextMenuOnKeyDown } from "@/components/ui/context-menu";
import { useSharedContextMenuTarget } from "@/components/common/shared-context-menu-registry";
import { useGameStore } from "@/store/game.store";
import { isChatMessageYesterdayOrOlder } from "./chat-message.helpers";
import { canReplyToChatMessage } from "@/features/chat/chat-reply.helpers";
import type { ChatMentionContext } from "@/features/chat/chat-mentions.helpers";

import { dispatchChatScrollToMessage } from "@/features/chat/chat-scroll-to-message";
import { ChatCharacterTooltip } from "@/features/chat/components/chat-character-tooltip";
import { ChatPlayerMessageView } from "@/features/chat/components/chat-player-message-view";
import { ChatReplyPreview } from "./chat-reply-preview";
import { ChatMessageBody } from "./chat-message-body";
import { ChatMessageContextMenu } from "./chat-message-context-menu";

type ChatMessageProps = {
  all: boolean;
  appearance?: ChatAppearanceSettings;
  message: ChatMessageType;
  guildName?: string;
  member?: GuildMember;
  mentionContext?: ChatMentionContext;
  onReply?: () => void;
  onDelete?: () => void;
  isDeleting?: boolean;
};

export const ChatMessage: FC<ChatMessageProps> = ({
  all,
  appearance,
  message,
  guildName,
  member,
  mentionContext,
  onReply,
  onDelete,
  isDeleting = false,
}) => {
  const heroName = useGameStore((state) => state.game?.hero.name);
  const gameInterface = useGameStore((state) => state.game?.interface);
  const memberColor = getMemberColorHex(member);
  const isMsgYesterday = isChatMessageYesterdayOrOlder(message.timestamp);

  const senderName = member?.name ?? message.characterData.nick;

  const isPlayerMessage =
    Boolean(guildName) && message.type !== MessageType.NPC;

  const menuTarget = useSharedContextMenuTarget(
    message.id,
    isPlayerMessage
      ? {
          className: "ll:w-44 ll:flex ll:flex-col",
          items: (
            <ChatMessageContextMenu
              canDelete={message.canDelete}
              canReply={canReplyToChatMessage(message)}
              gameInterface={gameInterface}
              heroName={heroName}
              isDeleting={isDeleting}
              message={message}
              onReply={onReply}
              onDelete={() => onDelete?.()}
            />
          ),
        }
      : null,
  );

  if (!guildName) return null;

  if (message.type === MessageType.NPC) return null;

  const scrollToOriginalMessage = () => {
    if (!message.replyTo?.messageId) return;
    dispatchChatScrollToMessage(message.replyTo.messageId);
  };

  return (
    <ChatPlayerMessageView
      {...menuTarget}
      tabIndex={0}
      onKeyDown={openContextMenuOnKeyDown}
      all={all}
      appearance={appearance}
      body=<ChatMessageBody
        isDeleting={isDeleting}
        isMsgYesterday={isMsgYesterday}
        mentionContext={mentionContext}
        message={message}
      />
      replyPreview={
        message.replyTo ? (
          <ChatReplyPreview
            reply={message.replyTo}
            onClick={scrollToOriginalMessage}
            className="ll:mb-0.5 ll:-ml-1.5 ll:-mr-0.5 ll:w-[calc(100%+8px)] ll:max-w-none ll:pl-1.5 ll:pr-0.5"
          />
        ) : null
      }
      guildName={guildName}
      isMsgYesterday={isMsgYesterday}
      messageId={message.id}
      sender={
        <ChatCharacterTooltip character={message.characterData}>
          <span
            className={cn(
              "ll:inline-block ll:font-bold ll:mr-0.5 ll:select-text",
            )}
            style={{ color: `#${memberColor}` }}
          >
            {senderName}:
          </span>
        </ChatCharacterTooltip>
      }
      timestamp={message.timestamp}
    />
  );
};
