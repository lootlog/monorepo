import { getNotificationColors } from "@/utils/notifications-and-detector/background";
import {
  CHAT_COMMAND_COLOR_KEYS,
  getChatCommandPrefix,
  type ChatCommandHints,
} from "@/features/chat/chat-command-prefix";
import { CHAT_INPUT_MAX_LENGTH } from "@/features/chat/chat.constants";
import {
  createChatInputHistory,
  recordChatInputHistory,
  stepChatInputHistory,
  type ChatInputHistory,
} from "@/features/chat/chat-input-history";
import {
  getChatMentionSegments,
  type ChatMentionContext,
} from "@/features/chat/chat-mentions.helpers";
import { ChatInputMentionOverlay } from "@/features/chat/components/chat-input-mention-overlay";
import { cn } from "cn";
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
  type Ref,
} from "react";

type ChatInputEditorProps = {
  ref?: Ref<ChatInputEditorHandle>;
  autoFocus?: boolean;
  caretIndex: number;
  commandHints?: ChatCommandHints;
  disabled?: boolean;
  message: string;
  mentionContext?: ChatMentionContext;
  placeholder: string;
  className?: string;
  onChange: (message: string, caretIndex: number) => void;
  onCaretChange: (caretIndex: number) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  size?: "sm" | "md";
};

const TEXT_SIZE_CLASS_NAMES = {
  sm: "ll:text-xs ll:leading-[14px]",
  md: "ll:text-[13px] ll:leading-[18px]",
};

export type ChatInputEditorHandle = {
  focus: (caretIndex: number) => void;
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

const stopPropagation = (event: { stopPropagation: () => void }) => {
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

export const ChatInputEditor = ({
  autoFocus,
  caretIndex,
  commandHints,
  disabled,
  message,
  mentionContext,
  placeholder,
  className,
  onChange,
  onCaretChange,
  onKeyDown,
  size = "sm",
  ref,
}: ChatInputEditorProps) => {
  const commandPrefix = getChatCommandPrefix(message);
  const hiddenPrefix = commandPrefix?.text ?? "";
  const commandHint = commandPrefix && commandHints?.[commandPrefix.mode];
  const text = message.slice(hiddenPrefix.length);
  const editorCaretIndex = Math.max(0, caretIndex - hiddenPrefix.length);
  const segments = getChatMentionSegments(text, mentionContext);
  const hasMention = segments.some((segment) => segment.isMention);

  const commandColor = commandPrefix
    ? getNotificationColors(CHAT_COMMAND_COLOR_KEYS[commandPrefix.mode], true)
        .text
    : undefined;

  const inputRef = useRef<HTMLInputElement>(null);
  const overlayTextRef = useRef<HTMLSpanElement>(null);
  const historyRef = useRef<ChatInputHistory>(null);
  const reportedTextRef = useRef(text);
  const reportedCaretRef = useRef(editorCaretIndex);
  const pendingCaretRef = useRef<number>(null);

  const attachInput = (input: HTMLInputElement) => {
    inputRef.current = input;
    input.addEventListener("keypress", stopPropagation);

    return () => {
      inputRef.current = null;
      input.removeEventListener("keypress", stopPropagation);
    };
  };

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

  return (
    <div
      className={cn("ll:relative ll:h-full ll:w-full ll:min-w-0", className)}
    >
      {hasMention ? (
        <ChatInputMentionOverlay
          ref={overlayTextRef}
          className={cn(
            TEXT_SIZE_CLASS_NAMES[size],
            disabled && "ll:opacity-50",
          )}
          color={commandColor}
          segments={segments}
        />
      ) : null}
      <input
        ref={attachInput}
        type="text"
        aria-label={placeholder}
        aria-description={commandHint || undefined}
        aria-disabled={disabled || undefined}
        autoComplete="off"
        spellCheck={false}
        readOnly={disabled}
        tabIndex={disabled ? -1 : 0}
        maxLength={CHAT_INPUT_MAX_LENGTH}
        data-slot="chat-input"
        value={text}
        style={{ color: hasMention ? "transparent" : commandColor }}
        className={cn(
          "ll:relative ll:block ll:h-full ll:w-full ll:min-w-0 ll:border-0 ll:bg-transparent ll:px-1 ll:py-0 ll:text-foreground ll:caret-white ll:cursor-text ll:outline-none",
          TEXT_SIZE_CLASS_NAMES[size],
          disabled && "ll:cursor-not-allowed ll:opacity-50",
        )}
        onChange={(event) => {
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
        }}
        onSelect={(event) => {
          const nextCaret = getCaret(event.currentTarget);

          if (nextCaret !== reportedCaretRef.current) {
            reportedCaretRef.current = nextCaret;
            onCaretChange(nextCaret + hiddenPrefix.length);
          }
        }}
        onScroll={alignOverlay}
        onMouseDown={stopPropagation}
        onInput={stopPropagation}
        onKeyDown={(event) => {
          event.stopPropagation();

          if (!disabled && !event.nativeEvent.isComposing) {
            handleEditingKey(event);
          }

          onKeyDown?.(event);

          if (event.key === "Enter") {
            event.preventDefault();
          }
        }}
        onKeyUp={stopPropagation}
        onPaste={handlePaste}
        onCut={stopPropagation}
      />
      {text ? null : (
        <span
          aria-hidden
          className={cn(
            "ll:pointer-events-none ll:absolute ll:left-1 ll:top-1/2 ll:-translate-y-1/2 ll:text-gray-500",
            TEXT_SIZE_CLASS_NAMES[size],
          )}
        >
          {commandHint || placeholder}
        </span>
      )}
    </div>
  );
};
