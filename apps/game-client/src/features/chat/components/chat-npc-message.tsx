import { useSharedContextMenuTarget } from "@/components/common/shared-context-menu-registry";
import { getMemberColorHex } from "@/utils/member-color";
import {
  getNpcKillKey,
  useNotificationsStore,
} from "@/store/notifications.store";
import { getTimerNpcId } from "@lootlog/domain/npc-identity";
import type {
  ChatMessageResponseDto as ChatMessageType,
  MemberSummaryResponseDto as GuildMember,
} from "@lootlog/client/main";

import type { ChatAppearanceSettings } from "@lootlog/schema/chat-appearance";
import type { NpcTypeColors } from "@lootlog/schema/npc-appearance";
import type { FC } from "react";
import { ChatCharacterTooltip } from "./chat-character-tooltip";
import { ChatNpcMessageView } from "./chat-npc-message-view";
import { ChatNpcMessageMenu } from "./chat-npc-message-menu";

type ChatNpcMessageProps = {
  all: boolean;
  appearance?: ChatAppearanceSettings;
  count?: number;
  lastReportAt?: string;
  guildName?: string;
  member?: GuildMember;
  message: ChatMessageType;
  npcTypeColors?: NpcTypeColors;
};

export const ChatNpcMessage: FC<ChatNpcMessageProps> = ({
  all,
  appearance,
  count = 1,
  lastReportAt,
  guildName,
  member,
  message,
  npcTypeColors,
}) => {
  const memberColor = getMemberColorHex(member);
  const { npc } = message;

  const killKey = npc?.world
    ? getNpcKillKey(message.guildId, npc.world, getTimerNpcId(npc))
    : undefined;

  const killedAt = useNotificationsStore((state) =>
    killKey ? state.recentNpcKills.get(killKey) : undefined,
  );

  const menuTarget = useSharedContextMenuTarget(
    message.id,
    npc && guildName
      ? {
          items: <ChatNpcMessageMenu message={message.message} npc={npc} />,
        }
      : null,
  );

  if (!npc || !guildName) return null;

  return (
    <div {...menuTarget}>
      <ChatNpcMessageView
        all={all}
        appearance={appearance}
        count={count}
        guildName={guildName}
        isKilled={
          killedAt !== undefined &&
          Date.parse(lastReportAt ?? message.timestamp) <= killedAt
        }
        memberColor={memberColor}
        message={message}
        npcTypeColors={npcTypeColors}
        senderName={member?.name ?? message.characterData.nick}
        wrapSender={(sender) => (
          <ChatCharacterTooltip character={message.characterData}>
            {sender}
          </ChatCharacterTooltip>
        )}
      />
    </div>
  );
};
