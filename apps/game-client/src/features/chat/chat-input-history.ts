export type ChatInputHistoryEntry = { text: string; caret: number };

export type ChatInputHistory = {
  entries: ChatInputHistoryEntry[];
  index: number;
  lastTypedAt: number;
};

const HISTORY_LIMIT = 100;

const TYPING_MERGE_WINDOW_MS = 1000;

export const createChatInputHistory = (text: string): ChatInputHistory => ({
  entries: [{ text, caret: text.length }],
  index: 0,
  lastTypedAt: Number.NEGATIVE_INFINITY,
});

export const recordChatInputHistory = (
  history: ChatInputHistory,
  entry: ChatInputHistoryEntry,
  typedAt?: number,
) => {
  const current = history.entries[history.index];

  const typedMore =
    typedAt !== undefined &&
    current !== undefined &&
    entry.text.length > current.text.length;

  const continuesTyping =
    typedMore &&
    history.index === history.entries.length - 1 &&
    typedAt - history.lastTypedAt < TYPING_MERGE_WINDOW_MS;

  history.entries.length = continuesTyping ? history.index : history.index + 1;
  history.entries.push(entry);

  if (history.entries.length > HISTORY_LIMIT) {
    history.entries.shift();
  }

  history.index = history.entries.length - 1;
  history.lastTypedAt = typedMore ? typedAt : Number.NEGATIVE_INFINITY;
};

export const stepChatInputHistory = (
  history: ChatInputHistory,
  direction: -1 | 1,
) => {
  const entry = history.entries[history.index + direction];

  if (!entry) {
    return null;
  }

  history.index += direction;
  history.lastTypedAt = Number.NEGATIVE_INFINITY;

  return entry;
};
