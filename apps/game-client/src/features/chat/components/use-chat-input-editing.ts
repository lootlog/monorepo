import { CHAT_INPUT_MAX_LENGTH } from "@/features/chat/chat.constants";
import {
  createChatInputHistory,
  recordChatInputHistory,
  stepChatInputHistory,
  type ChatInputHistory,
} from "@/features/chat/chat-input-history";
import type { ChatMentionSegment } from "@/features/chat/chat-mentions.helpers";
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
  type Ref,
  type SyntheticEvent,
} from "react";

export type ChatInputEditorHandle = {
  focus: (caretIndex: number) => void;
};

type ChatInputEditingOptions = {
  ref?: Ref<ChatInputEditorHandle>;
  autoFocus?: boolean;
  disabled?: boolean;
  editorCaretIndex: number;
  hiddenPrefix: string;
  segments: ChatMentionSegment[];
  text: string;
  onChange: (message: string, caretIndex: number) => void;
  onCaretChange: (caretIndex: number) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
};

const toSingleLine = (text: string) =>
  text.replace(/\r\n?|\n/gu, " ").replace(/\u00a0/gu, " ");

const getCaret = (input: HTMLInputElement) =>
  (input.selectionDirection === "backward"
    ? input.selectionStart
    : input.selectionEnd) ?? input.value.length;

const getSelectionRange = (input: HTMLInputElement): [number, number] => [
  input.selectionStart ?? input.value.length,
  input.selectionEnd ?? input.value.length,
];

export const stopPropagation = (event: { stopPropagation: () => void }) => {
  event.stopPropagation();
};

const isUndoShortcut = (event: KeyboardEvent) =>
  (event.ctrlKey || event.metaKey) &&
  !event.altKey &&
  !event.shiftKey &&
  event.key.toLowerCase() === "z";

const isRedoShortcut = (event: KeyboardEvent) =>
  (event.ctrlKey || event.metaKey) &&
  !event.altKey &&
  ((event.shiftKey && event.key.toLowerCase() === "z") ||
    (!event.shiftKey && event.key.toLowerCase() === "y"));

export const useChatInputEditing = ({
  ref,
  autoFocus,
  disabled,
  editorCaretIndex,
  hiddenPrefix,
  segments,
  text,
  onChange,
  onCaretChange,
  onKeyDown,
}: ChatInputEditingOptions) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayTextRef = useRef<HTMLSpanElement>(null);
  const historyRef = useRef<ChatInputHistory>(null);
  const reportedTextRef = useRef(text);
  const reportedCaretRef = useRef(editorCaretIndex);
  const pendingCaretRef = useRef<number>(null);

  const attachInput = (input: HTMLInputElement | null) => {
    inputRef.current = input;
  };

  const attachOverlayText = (overlayText: HTMLSpanElement | null) => {
    overlayTextRef.current = overlayText;
  };

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- native keypress listener that keeps typed keys from reaching the game's own key handlers
  useEffect(() => {
    const input = inputRef.current;

    if (!input) return undefined;

    input.addEventListener("keypress", stopPropagation);

    return () => input.removeEventListener("keypress", stopPropagation);
  }, []);

  const getHistory = () => {
    if (!historyRef.current) {
      historyRef.current = createChatInputHistory(reportedTextRef.current);
    }

    return historyRef.current;
  };

  const alignOverlay = () => {
    const input = inputRef.current;
    const overlayText = overlayTextRef.current;

    if (input && overlayText) {
      overlayText.style.transform = `translateX(${-input.scrollLeft}px)`;
    }
  };

  const report = (nextText: string, nextCaret: number) => {
    reportedTextRef.current = nextText;
    reportedCaretRef.current = nextCaret;
    onChange(`${hiddenPrefix}${nextText}`, nextCaret + hiddenPrefix.length);
  };

  const replaceRange = (start: number, end: number, inserted: string) => {
    const input = inputRef.current;

    if (!input) {
      return;
    }

    const nextText = `${input.value.slice(0, start)}${inserted}${input.value.slice(end)}`;
    const nextCaret = start + inserted.length;
    recordChatInputHistory(getHistory(), { text: nextText, caret: nextCaret });
    pendingCaretRef.current = nextCaret;
    report(nextText, nextCaret);
  };

  const restoreHistory = (direction: -1 | 1) => {
    const entry = stepChatInputHistory(getHistory(), direction);

    if (entry) {
      pendingCaretRef.current = entry.caret;
      report(entry.text, entry.caret);
    }
  };

  const deletePreviousWord = (input: HTMLInputElement) => {
    const [start, end] = getSelectionRange(input);

    if (start !== end) {
      replaceRange(start, end, "");

      return;
    }

    const prefix = input.value.slice(0, end);
    const deletion = prefix.match(/\S+\s*$/u) ?? prefix.match(/\s+$/u);

    if (deletion) {
      replaceRange(end - deletion[0].length, end, "");
    }
  };

  const deleteMentionAtCaret = (
    input: HTMLInputElement,
    key: "Backspace" | "Delete",
  ) => {
    const [caret, selectionEnd] = getSelectionRange(input);

    if (caret !== selectionEnd) {
      return false;
    }

    let start = 0;

    for (const segment of segments) {
      const end = start + segment.text.length;

      const touchesCaret =
        key === "Backspace"
          ? caret > start && caret <= end
          : caret >= start && caret < end;

      if (segment.isMention && touchesCaret) {
        replaceRange(start, end, "");

        return true;
      }

      start = end;
    }

    return false;
  };

  const handleEditingKey = (event: KeyboardEvent<HTMLInputElement>) => {
    const input = event.currentTarget;

    if (isUndoShortcut(event) || isRedoShortcut(event)) {
      event.preventDefault();
      restoreHistory(isUndoShortcut(event) ? -1 : 1);

      return;
    }

    if (event.key !== "Backspace" && event.key !== "Delete") {
      return;
    }

    if (event.key === "Backspace" && event.ctrlKey) {
      if (!event.altKey && !event.metaKey) {
        event.preventDefault();
        deletePreviousWord(input);
      }

      return;
    }

    const [start, end] = getSelectionRange(input);

    if (event.key === "Backspace" && hiddenPrefix && start === 0 && end === 0) {
      event.preventDefault();
      onChange(text, 0);

      return;
    }

    if (deleteMentionAtCaret(input, event.key)) {
      event.preventDefault();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
    event.preventDefault();

    if (disabled) {
      return;
    }

    const input = event.currentTarget;
    const [start, end] = getSelectionRange(input);

    const availableLength =
      CHAT_INPUT_MAX_LENGTH - (input.value.length - (end - start));

    const inserted = toSingleLine(
      event.clipboardData.getData("text/plain"),
    ).slice(0, Math.max(0, availableLength));

    if (inserted || start !== end) {
      replaceRange(start, end, inserted);
    }
  };

  useImperativeHandle(ref, () => ({
    focus: (nextCaretIndex) => {
      const input = inputRef.current;

      if (!input) {
        return;
      }

      const nextCaret = Math.max(0, nextCaretIndex - hiddenPrefix.length);
      input.focus({ preventScroll: true });
      input.setSelectionRange(nextCaret, nextCaret);
      reportedCaretRef.current = nextCaret;
    },
  }));

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- moves the input caret and the undo history after the message changed outside of typing, before the browser paints the caret at the end
  useLayoutEffect(() => {
    const input = inputRef.current;

    if (!input) {
      return;
    }

    const reportedText = reportedTextRef.current;

    if (text !== reportedText) {
      const movedLength = reportedText.length - text.length;

      const movedIntoPrefix =
        movedLength > 0 &&
        reportedText.endsWith(text) &&
        hiddenPrefix.endsWith(reportedText.slice(0, movedLength));

      const nextCaret = movedIntoPrefix
        ? Math.max(0, reportedCaretRef.current - movedLength)
        : (pendingCaretRef.current ?? editorCaretIndex);

      if (movedIntoPrefix) {
        historyRef.current = createChatInputHistory(text);
      } else {
        recordChatInputHistory(getHistory(), { text, caret: nextCaret });
      }

      reportedTextRef.current = text;
      pendingCaretRef.current = nextCaret;
    }

    const pendingCaret = pendingCaretRef.current;
    pendingCaretRef.current = null;

    if (pendingCaret !== null) {
      reportedCaretRef.current = pendingCaret;

      if (document.activeElement === input) {
        input.setSelectionRange(pendingCaret, pendingCaret);
      }
    }

    alignOverlay();
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- focuses the input once when the composer mounts with autofocus
  useEffect(() => {
    const input = inputRef.current;

    if (autoFocus && input && document.activeElement !== input) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }, [autoFocus]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;

    const isComposing =
      "isComposing" in event.nativeEvent &&
      event.nativeEvent.isComposing === true;

    const nextText = isComposing
      ? input.value
      : toSingleLine(input.value).slice(0, CHAT_INPUT_MAX_LENGTH);

    const nextCaret = Math.min(getCaret(input), nextText.length);

    recordChatInputHistory(
      getHistory(),
      { text: nextText, caret: nextCaret },
      event.timeStamp,
    );
    pendingCaretRef.current = null;
    report(nextText, nextCaret);
  };

  const handleSelect = (event: SyntheticEvent<HTMLInputElement>) => {
    const nextCaret = getCaret(event.currentTarget);

    if (nextCaret !== reportedCaretRef.current) {
      reportedCaretRef.current = nextCaret;
      onCaretChange(nextCaret + hiddenPrefix.length);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();

    if (!disabled && !event.nativeEvent.isComposing) {
      handleEditingKey(event);
    }

    onKeyDown?.(event);

    if (event.key === "Enter") {
      event.preventDefault();
    }
  };

  return {
    attachInput,
    attachOverlayText,
    alignOverlay,
    handleChange,
    handleSelect,
    handleKeyDown,
    handlePaste,
  };
};
