import { useEffect } from "react";
import type { useChatGuildData } from "./use-chat-guild-data";
import type { useHiddenNpcTypes } from "@/features/chat/hooks/use-hidden-npc-types";
import {
  hasCurrentUserMention,
  normalizeChatMentionName,
} from "../chat-mentions.helpers";
import { reconcileChatReadState, type ChatReadState } from "../chat-read-state";

type ChatGuildData = ReturnType<typeof useChatGuildData>;

type ChatReadStateReconciliation = {
  visibleGuilds: ReadonlyArray<{ id: string }> | undefined;
  hasMessagesResponse: boolean;
  hiddenNpcTypes: ReturnType<typeof useHiddenNpcTypes>["hiddenNpcTypes"];
  messagesByGuildId: ChatGuildData["messagesByGuildId"];
  mentionContextsByGuildId: ChatGuildData["mentionContextsByGuildId"];
  failedGuildIds: ChatGuildData["failedGuildIds"];
  setReadState: (update: (state: ChatReadState) => ChatReadState) => void;
};

export const useChatReadStateReconciliation = ({
  visibleGuilds,
  hasMessagesResponse,
  hiddenNpcTypes,
  messagesByGuildId,
  mentionContextsByGuildId,
  failedGuildIds,
  setReadState,
}: ChatReadStateReconciliation) => {
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- reconciles the persisted chat read state in its store with the loaded messages
  useEffect(() => {
    if (!visibleGuilds) return;
    // oxlint-disable-next-line react-doctor/no-pass-data-to-parent -- the read state is persisted by the caller, and loaded messages are the event that reconciles it
    setReadState((current) =>
      reconcileChatReadState(current, {
        allowedGuildIds: new Set(visibleGuilds.map((guild) => guild.id)),
        failedGuildIds: new Set(failedGuildIds),
        hiddenNpcTypes,
        messagesByGuildId: hasMessagesResponse ? messagesByGuildId : {},
        hasAttention: (guildId, message) => {
          const context = mentionContextsByGuildId[guildId];

          const repliesToMe = Boolean(
            message.replyTo &&
            context?.currentUserNames?.some(
              (name) =>
                normalizeChatMentionName(name) ===
                normalizeChatMentionName(message.replyTo?.senderNick ?? ""),
            ),
          );

          return repliesToMe || hasCurrentUserMention(message.message, context);
        },
      }),
    );
  }, [
    visibleGuilds,
    hasMessagesResponse,
    hiddenNpcTypes,
    messagesByGuildId,
    mentionContextsByGuildId,
    failedGuildIds,
    setReadState,
  ]);
};
