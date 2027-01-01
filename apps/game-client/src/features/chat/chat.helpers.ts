import { isEqual } from "es-toolkit";
import type { ChatMessageResponseDto as ChatMessageType } from "@lootlog/client/main";
import { CHAT_MESSAGE_LIMIT } from "@lootlog/schema/chat";
import type { ChatFilter } from "@/store/chat.store";
import { MessageType } from "@/api/chat.api";
import { format, isSameLocalDay } from "@/utils/local-date";
import { resolveNpcType } from "@lootlog/domain/npc-routing";
import type { NpcTypeEnum } from "@lootlog/schema/npc-type";

const CHAT_MESSAGE_DEDUPE_WINDOW_MS = 200;

const CHAT_NPC_GROUP_WINDOW_MS = 60_000;

export const CHAT_VISIBLE_MESSAGE_LIMIT = 500;

type ChatMessageKeys = {
  timestamp: number;
  dedupeKey: string;
  npcType?: NpcTypeEnum | null;
  npcGroupKey?: string;
  npcDayKey?: string;
};

const keysByMessage = new WeakMap<ChatMessageType, ChatMessageKeys>();

const getChatMessageKeys = (message: ChatMessageType) => {
  let keys = keysByMessage.get(message);

  if (!keys) {
    keys = {
      timestamp: Date.parse(message.timestamp),
      dedupeKey: `${message.message?.trim() ?? ""}_${message.senderId}_${message.npc?.id ?? ""}`,
    };
    keysByMessage.set(message, keys);
  }

  return keys;
};

type ChatDateDividerRow = {
  kind: "date-divider";
  key: string;
  timestamp: string;
};

export type ChatRenderableMessage =
  | ChatDateDividerRow
  | {
      kind: "message";
      key: string;
      message: ChatMessageType;
    }
  | {
      kind: "npc-group";
      key: string;
      count: number;
      messageIds: string[];
      message: ChatMessageType;
    };

export const areChatRenderablesEqual = (
  left: ChatRenderableMessage,
  right: ChatRenderableMessage,
): boolean => {
  if (left === right) return true;

  if (left.key !== right.key) return false;

  if (left.kind === "date-divider")
    return right.kind === "date-divider" && left.timestamp === right.timestamp;

  if (left.kind === "message")
    return right.kind === "message" && left.message === right.message;

  return (
    right.kind === "npc-group" &&
    left.message === right.message &&
    left.count === right.count &&
    isEqual(left.messageIds, right.messageIds)
  );
};

export const getNextSelectedGuildId = (
  selectedGuildId: string | undefined,
  guilds?: { id: string }[],
) => {
  if (!guilds) {
    return undefined;
  }

  if (guilds.length === 0) {
    return selectedGuildId ? "" : undefined;
  }

  if (
    selectedGuildId === "all" ||
    guilds.some((guild) => guild.id === selectedGuildId)
  ) {
    return undefined;
  }

  return guilds[0]?.id;
};

export type ChatMessageGroup = {
  message: ChatMessageType;
  messageIds: string[];
};

type TimedChatMessageGroup = {
  timestamp: number;
  group: ChatMessageGroup;
};

type ChatMessageMatches =
  | TimedChatMessageGroup
  | Map<number, TimedChatMessageGroup>;

const getChatTimeBucket = (timestamp: number) =>
  Math.floor(timestamp / CHAT_MESSAGE_DEDUPE_WINDOW_MS);

const findDuplicateChatMessage = (
  matches: ChatMessageMatches,
  timestamp: number,
) => {
  if (!(matches instanceof Map))
    return Math.abs(matches.timestamp - timestamp) <=
      CHAT_MESSAGE_DEDUPE_WINDOW_MS
      ? matches.group
      : undefined;

  const bucket = getChatTimeBucket(timestamp);

  for (let index = bucket - 1; index <= bucket + 1; index += 1) {
    const candidate = matches.get(index);

    if (
      candidate &&
      Math.abs(candidate.timestamp - timestamp) <= CHAT_MESSAGE_DEDUPE_WINDOW_MS
    )
      return candidate.group;
  }
};

export const groupDuplicateChatMessages = (messages: ChatMessageType[]) => {
  const unique: TimedChatMessageGroup[] = [];
  const groupsByKey = new Map<string, ChatMessageMatches>();

  for (const message of messages) {
    const { timestamp, dedupeKey } = getChatMessageKeys(message);
    const matches = groupsByKey.get(dedupeKey);
    const duplicate = matches && findDuplicateChatMessage(matches, timestamp);

    if (duplicate) {
      duplicate.messageIds.push(message.id);
      continue;
    }

    const entry = { timestamp, group: { message, messageIds: [message.id] } };
    unique.push(entry);

    if (!matches) {
      groupsByKey.set(dedupeKey, entry);
    } else if (matches instanceof Map) {
      matches.set(getChatTimeBucket(timestamp), entry);
    } else {
      const byBucket = new Map<number, TimedChatMessageGroup>();
      byBucket.set(getChatTimeBucket(matches.timestamp), matches);
      byBucket.set(getChatTimeBucket(timestamp), entry);
      groupsByKey.set(dedupeKey, byBucket);
    }
  }

  return unique
    .sort((first, second) => first.timestamp - second.timestamp)
    .map(({ group }) => group);
};

export const getReadChatMessageIds = (
  groups: ChatMessageGroup[],
  visibleIds: readonly string[],
  atEnd = false,
) => {
  const visible = atEnd ? undefined : new Set(visibleIds);
  const ids: string[] = [];

  for (const group of groups) {
    if (visible && !visible.has(group.message.id)) continue;

    for (const id of group.messageIds) ids.push(id);
  }

  return ids;
};

const EMPTY_HIDDEN_NPC_TYPES: ReadonlySet<NpcTypeEnum> = new Set();

export const isHiddenNpcChatMessage = (
  message: ChatMessageType,
  hiddenNpcTypes: ReadonlySet<NpcTypeEnum>,
) => {
  if (hiddenNpcTypes.size === 0) return false;

  if (message.type !== MessageType.NPC || !message.npc) return false;
  const keys = getChatMessageKeys(message);

  if (keys.npcType === undefined) keys.npcType = resolveNpcType(message.npc);

  return keys.npcType !== null && hiddenNpcTypes.has(keys.npcType);
};

const matchesChatFilter = (message: ChatMessageType, filter: ChatFilter) => {
  if (message.type === MessageType.PARTY_GATHERING) return false;

  if (filter === "all") return true;

  if (filter === "normal")
    return (
      message.type === MessageType.NORMAL ||
      message.type === MessageType.NOTIFICATION
    );

  return message.type === MessageType.NPC;
};

export const getMessagesForSelectedGuild = (
  messageCache: Record<string, ChatMessageType[]>,
  selectedGuildId?: string,
  chatFilter: ChatFilter = "all",
  hiddenNpcTypes: ReadonlySet<NpcTypeEnum> = EMPTY_HIDDEN_NPC_TYPES,
) => {
  const histories =
    selectedGuildId === "all"
      ? Object.values(messageCache)
      : [messageCache[selectedGuildId ?? ""] ?? []];

  const visible: ChatMessageType[] = [];

  for (const history of histories) {
    for (const message of history) {
      if (
        message.timestamp &&
        matchesChatFilter(message, chatFilter) &&
        !isHiddenNpcChatMessage(message, hiddenNpcTypes)
      )
        visible.push(message);
    }
  }

  return visible;
};

const getChatNpcGroupKey = (
  message: ChatMessageType,
  dayKey: string,
  keys: ChatMessageKeys,
) => {
  if (keys.npcGroupKey && keys.npcDayKey === dayKey) return keys.npcGroupKey;
  const npc = message.npc;

  if (!npc) {
    return "";
  }

  keys.npcDayKey = dayKey;
  keys.npcGroupKey = [
    dayKey,
    message.guildId,
    npc.id,
    npc.name,
    npc.location,
    npc.lvl,
    npc.prof,
    npc.wt,
    npc.type,
    npc.icon,
    npc.hpp ?? "",
    npc.x ?? "",
    npc.y ?? "",
  ].join(":");

  return keys.npcGroupKey;
};

type ChatNpcGroupRow = Extract<ChatRenderableMessage, { kind: "npc-group" }>;

export const getChatRenderableMessages = (
  messages: ChatMessageType[],
): ChatRenderableMessage[] => {
  const rows: ChatRenderableMessage[] = [];
  let previousDayKey = "";
  const previousDay = new Date(Number.NaN);
  const date = new Date(0);

  const activeNpcGroups = new Map<
    string,
    { firstTimestamp: number; row: ChatNpcGroupRow }
  >();

  for (const message of messages) {
    const keys = getChatMessageKeys(message);
    const timestamp = keys.timestamp;
    date.setTime(timestamp);

    const dayKey = isSameLocalDay(date, previousDay)
      ? previousDayKey
      : format(date, "yyyy-MM-dd");

    let row: Exclude<ChatRenderableMessage, ChatDateDividerRow>;

    if (message.type === MessageType.NPC && message.npc) {
      const groupKey = getChatNpcGroupKey(message, dayKey, keys);
      const group = activeNpcGroups.get(groupKey);

      if (
        group &&
        timestamp - group.firstTimestamp <= CHAT_NPC_GROUP_WINDOW_MS
      ) {
        group.row.count += 1;
        group.row.messageIds.push(message.id);
        continue;
      }

      row = {
        kind: "npc-group",
        key: `npc-group:${message.id}`,
        count: 1,
        messageIds: [message.id],
        message,
      };

      activeNpcGroups.set(groupKey, { firstTimestamp: timestamp, row });
    } else {
      row = { kind: "message", key: message.id, message };
    }

    if (dayKey !== previousDayKey) {
      rows.push({
        kind: "date-divider",
        key: `date-divider:${dayKey}`,
        timestamp: message.timestamp,
      });
      previousDayKey = dayKey;
      previousDay.setTime(timestamp);
    }

    rows.push(row);
  }

  return rows;
};

export const getCurrentChatMessages = (
  messageCache: Record<string, ChatMessageType[]>,
  selectedGuildId: string | undefined,
  chatFilter: ChatFilter,
  hiddenNpcTypes: ReadonlySet<NpcTypeEnum> = EMPTY_HIDDEN_NPC_TYPES,
) => {
  const groups = groupDuplicateChatMessages(
    getMessagesForSelectedGuild(
      messageCache,
      selectedGuildId,
      chatFilter,
      hiddenNpcTypes,
    ),
  );

  return {
    groups,
    messages: groups
      .slice(-CHAT_VISIBLE_MESSAGE_LIMIT)
      .map((group) => group.message),
  };
};

export const mergeChatMessageHistories = (
  cachedMessages: ChatMessageType[] = [],
  serverMessages: ChatMessageType[] = [],
) => {
  const messagesById = new Map<
    string,
    { message: ChatMessageType; insertionOrder: number; timestamp: number }
  >();

  let nextInsertionOrder = 0;

  for (const message of cachedMessages) {
    messagesById.set(message.id, {
      message,
      timestamp: Date.parse(message.timestamp),
      insertionOrder: nextInsertionOrder,
    });
    nextInsertionOrder += 1;
  }

  for (const message of serverMessages) {
    const cachedMessage = messagesById.get(message.id);
    messagesById.set(message.id, {
      message,
      timestamp: Date.parse(message.timestamp),
      insertionOrder: cachedMessage?.insertionOrder ?? nextInsertionOrder,
    });

    if (!cachedMessage) {
      nextInsertionOrder += 1;
    }
  }

  return [...messagesById.values()]
    .sort((firstEntry, secondEntry) => {
      const timestampDifference = firstEntry.timestamp - secondEntry.timestamp;

      if (Number.isFinite(timestampDifference) && timestampDifference !== 0) {
        return timestampDifference;
      }

      return firstEntry.insertionOrder - secondEntry.insertionOrder;
    })
    .slice(-CHAT_MESSAGE_LIMIT)
    .map((entry) => entry.message);
};

export const upsertChatMessage = (
  messages: ChatMessageType[] = [],
  nextMessage: ChatMessageType,
) => {
  const existingMessageIndex = messages.findIndex(
    (message) => message.id === nextMessage.id,
  );

  const updatedMessages =
    existingMessageIndex === -1
      ? [...messages, nextMessage]
      : messages.map((message) =>
          message.id === nextMessage.id ? nextMessage : message,
        );

  return updatedMessages.slice(-CHAT_MESSAGE_LIMIT);
};

export const removeChatMessage = (
  messages: ChatMessageType[] = [],
  messageId: string,
) => {
  return messages.filter((message) => message.id !== messageId);
};

export const updateChatMessage = (
  messages: ChatMessageType[] = [],
  messageId: string,
  messageBody: string,
) => {
  return messages.map((message) =>
    message.id === messageId
      ? {
          ...message,
          message: messageBody,
        }
      : message,
  );
};
