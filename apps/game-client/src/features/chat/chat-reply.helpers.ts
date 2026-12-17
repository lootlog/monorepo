import { MessageType } from "@/api/chat.api";
import type { ChatMessageResponseDto } from "@lootlog/client/main";
import type { ChatReplyDraft } from "@/store/chat.store";

const MAX_REPLY_SNIPPET_LENGTH = 72;

const ELLIPSIS = "...";

type ReplyableChatMessageType =
  | typeof MessageType.NORMAL
  | typeof MessageType.NOTIFICATION;

type ReplyLike = Pick<ChatReplyDraft, "message" | "type">;

export const canReplyToChatMessage = (
  message: Pick<ChatMessageResponseDto, "type">,
): message is Pick<ChatMessageResponseDto, "type"> & {
  type: ReplyableChatMessageType;
} => {
  return (
    message.type === MessageType.NORMAL ||
    message.type === MessageType.NOTIFICATION
  );
};

export const getChatReplyText = ({ message, type }: ReplyLike) =>
  type === MessageType.NOTIFICATION ? `[P] ${message}` : message;

export const getChatReplySnippet = (reply: ReplyLike) => {
  const replyText = getChatReplyText(reply);

  if (replyText.length <= MAX_REPLY_SNIPPET_LENGTH) {
    return replyText;
  }

  return `${replyText.slice(0, MAX_REPLY_SNIPPET_LENGTH - ELLIPSIS.length)}${ELLIPSIS}`;
};

const resolvedReplies = new WeakMap<
  ChatMessageResponseDto,
  ChatMessageResponseDto
>();

export const resolveChatReplyNames = (
  messages: ChatMessageResponseDto[],
  messagesByGuildId: Record<string, ChatMessageResponseDto[]>,
  membersByGuildId: Record<string, Record<string, { name: string }>>,
): ChatMessageResponseDto[] => {
  const namesByGuild = new Map(
    Object.entries(messagesByGuildId).map(([guildId, history]) => [
      guildId,
      new Map(
        history.map((message) => [
          message.id,
          membersByGuildId[guildId]?.[message.senderId]?.name,
        ]),
      ),
    ]),
  );

  return messages.map((message) => {
    if (!message.replyTo) return message;

    const name = namesByGuild
      .get(message.guildId)
      ?.get(message.replyTo.messageId);

    if (!name || name === message.replyTo.senderNick) return message;
    const cached = resolvedReplies.get(message);

    if (cached?.replyTo?.senderNick === name) return cached;

    const resolved = {
      ...message,
      replyTo: { ...message.replyTo, senderNick: name },
    };

    resolvedReplies.set(message, resolved);

    return resolved;
  });
};
