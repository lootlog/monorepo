import { getNotificationColors } from "@/utils/notifications-and-detector/background";
import {
  CHAT_COMMAND_COLOR_KEYS,
  getChatCommandPrefix,
  type ChatCommandHints,
} from "@/features/chat/chat-command-prefix";
import { CHAT_INPUT_MAX_LENGTH } from "@/features/chat/chat.constants";
import {
  getChatMentionSegments,
  type ChatMentionContext,
} from "@/features/chat/chat-mentions.helpers";
import { ChatInputMentionOverlay } from "@/features/chat/components/chat-input-mention-overlay";
import { cn } from "cn";
import {
  stopPropagation,
  useChatInputEditing,
  type ChatInputEditorHandle,
} from "@/features/chat/components/use-chat-input-editing";
import type { KeyboardEvent, Ref } from "react";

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

  const {
    attachInput,
    attachOverlayText,
    alignOverlay,
    handleChange,
    handleSelect,
    handleKeyDown,
    handlePaste,
  } = useChatInputEditing({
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
  });

  return (
    <div
      className={cn("ll:relative ll:h-full ll:w-full ll:min-w-0", className)}
    >
      {hasMention ? (
        <ChatInputMentionOverlay
          ref={attachOverlayText}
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
        onChange={handleChange}
        onSelect={handleSelect}
        onScroll={alignOverlay}
        onMouseDown={stopPropagation}
        onInput={stopPropagation}
        onKeyDown={handleKeyDown}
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
