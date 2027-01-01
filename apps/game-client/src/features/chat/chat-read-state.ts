import type { ChatMessageResponseDto } from "@lootlog/client/main";
import { CHAT_MESSAGE_LIMIT } from "@lootlog/schema/chat";
import type { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { isHiddenNpcChatMessage } from "./chat.helpers";

type ChatReadEntry = {
  id: string;
  type: ChatMessageResponseDto["type"];
  attention: boolean;
  read: boolean;
};

export type ChatReadState = Record<string, ChatReadEntry[]>;

export const receiveChatMessage = (
  state: ChatReadState,
  message: ChatMessageResponseDto,
) => {
  if (message.type === "PARTY_GATHERING") return state;
  const entries = state[message.guildId] ?? [];

  if (entries.some((entry) => entry.id === message.id)) return state;

  return {
    ...state,
    [message.guildId]: [
      ...entries,
      { id: message.id, type: message.type, attention: false, read: false },
    ].slice(-CHAT_MESSAGE_LIMIT),
  };
};

export const markChatMessagesRead = (
  state: ChatReadState,
  messageIds: readonly string[],
) => {
  const visible = new Set(messageIds);
  let result: ChatReadState | undefined;

  for (const [guildId, entries] of Object.entries(state)) {
    if (!entries.some((entry) => !entry.read && visible.has(entry.id)))
      continue;
    result ??= { ...state };
    result[guildId] = entries.map((entry) =>
      visible.has(entry.id) ? { ...entry, read: true } : entry,
    );
  }

  return result ?? state;
};

export const getChatUnreadSummary = (state: ChatReadState, guildId: string) => {
  const entries = (
    guildId === "all" ? Object.values(state).flat() : (state[guildId] ?? [])
  ).filter((entry) => !entry.read);

  return {
    ids: new Set(entries.map((entry) => entry.id)),
    attention: entries.filter((entry) => entry.attention).length,
    conversations: entries.some(
      (entry) => entry.type === "NORMAL" || entry.type === "NOTIFICATION",
    ),
    reports: entries.some((entry) => entry.type === "NPC"),
  };
};

let sharedUnreadGuildIds: ReadonlySet<string> = new Set();

export const getUnreadGuildIds = (
  state: ChatReadState,
  guildIds: readonly string[],
): ReadonlySet<string> => {
  const unreadGuildIds = guildIds.filter((guildId) =>
    state[guildId]?.some((entry) => !entry.read),
  );

  if (
    unreadGuildIds.length !== sharedUnreadGuildIds.size ||
    !unreadGuildIds.every((guildId) => sharedUnreadGuildIds.has(guildId))
  ) {
    sharedUnreadGuildIds = new Set(unreadGuildIds);
  }

  return sharedUnreadGuildIds;
};

type ReconcileChatReadStateInput = {
  allowedGuildIds: ReadonlySet<string>;
  failedGuildIds: ReadonlySet<string>;
  hiddenNpcTypes: ReadonlySet<NpcTypeEnum>;
  messagesByGuildId: Record<string, ChatMessageResponseDto[]>;
  hasAttention: (guildId: string, message: ChatMessageResponseDto) => boolean;
};

export const reconcileChatReadState = (
  state: ChatReadState,
  {
    allowedGuildIds,
    failedGuildIds,
    hiddenNpcTypes,
    messagesByGuildId,
    hasAttention,
  }: ReconcileChatReadStateInput,
) => {
  let next = state;

  if (Object.keys(state).some((guildId) => !allowedGuildIds.has(guildId))) {
    next = Object.fromEntries(
      Object.entries(state).filter(([guildId]) => allowedGuildIds.has(guildId)),
    );
  }

  for (const [guildId, allMessages] of Object.entries(messagesByGuildId)) {
    const entries = next[guildId];

    if (!entries?.length || failedGuildIds.has(guildId)) continue;

    const historyOffset = allMessages.length - entries.length;
    let messagesById: Map<string, ChatMessageResponseDto> | undefined;
    const retained: ChatReadEntry[] = [];
    let changed = false;

    for (const [index, entry] of entries.entries()) {
      let message = allMessages[historyOffset + index];

      if (message?.id !== entry.id) {
        messagesById ??= new Map(allMessages.map((item) => [item.id, item]));
        message = messagesById.get(entry.id);
      }

      if (!message || isHiddenNpcChatMessage(message, hiddenNpcTypes)) {
        changed = true;
        continue;
      }

      if (!entry.attention && hasAttention(guildId, message)) {
        changed = true;
        retained.push({ ...entry, attention: true });
      } else {
        retained.push(entry);
      }
    }

    if (changed) {
      if (next === state) next = { ...state };
      next[guildId] = retained;
    }
  }

  return next;
};
