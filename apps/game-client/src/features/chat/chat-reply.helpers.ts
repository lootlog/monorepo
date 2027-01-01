import { MessageType } from "@/api/chat.api";
import type { ChatMessageResponseDto } from "@lootlog/client/main";
import type { ChatReplyDraft } from "@/store/chat.store";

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

const resolvedReplies = new WeakMap<
  ChatMessageResponseDto,
  ChatMessageResponseDto
>();

export const resolveChatReplyNames = (
  messages: ChatMessageResponseDto[],
  messagesByGuildId: Record<string, ChatMessageResponseDto[]>,
  membersByGuildId: Record<string, Record<string, { name: string }>>,
): ChatMessageResponseDto[] => {
  if (!messages.some((message) => message.replyTo)) return messages;
  const namesByGuild = new Map<string, Map<string, string | undefined>>();

  return messages.map((message) => {
    if (!message.replyTo) return message;

    const { guildId } = message;
    let names = namesByGuild.get(guildId);

    if (!names) {
      const members = membersByGuildId[guildId];
      const history = messagesByGuildId[guildId];

      if (!members || !history) return message;

      names = new Map();

      for (const source of history)
        names.set(source.id, members[source.senderId]?.name);
      namesByGuild.set(guildId, names);
    }

    const name = names.get(message.replyTo.messageId);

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
