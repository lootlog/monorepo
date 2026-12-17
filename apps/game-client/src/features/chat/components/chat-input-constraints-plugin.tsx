import { CHAT_INPUT_MAX_LENGTH } from "@/features/chat/chat.constants";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import {
  $getChatInputSelectionOffsets,
  $selectChatInputRange,
} from "@/features/chat/chat-input-editor.helpers";
import {
  $getRoot,
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_CRITICAL,
  COMMAND_PRIORITY_HIGH,
  CONTROLLED_TEXT_INSERTION_COMMAND,
  INSERT_LINE_BREAK_COMMAND,
  INSERT_PARAGRAPH_COMMAND,
  PASTE_COMMAND,
} from "lexical";
import { useEffect, type FC } from "react";

const normalizeChatInputText = (
  text: string,
  maxLength = CHAT_INPUT_MAX_LENGTH,
) => {
  return text
    .replace(/\r\n?|\n/gu, " ")
    .replace(/\u00a0/gu, " ")
    .slice(0, maxLength);
};

const getAvailableLength = () => {
  const root = $getRoot();
  const selection = $getSelection();

  const [anchorOffset, focusOffset]: [number, number] = $isRangeSelection(
    selection,
  )
    ? $getChatInputSelectionOffsets(selection)
    : [root.getTextContentSize(), root.getTextContentSize()];

  const selectedLength = Math.abs(anchorOffset - focusOffset);

  return Math.max(
    0,
    CHAT_INPUT_MAX_LENGTH - (root.getTextContentSize() - selectedLength),
  );
};

const insertConstrainedText = (text: string) => {
  const selection = $getSelection();

  if (!$isRangeSelection(selection)) {
    return false;
  }

  const insertedText = normalizeChatInputText(text, getAvailableLength());

  if (insertedText) {
    selection.insertText(insertedText);
  }

  return true;
};

export const ChatInputConstraintsPlugin: FC = () => {
  const [editor] = useLexicalComposerContext();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- registers the Lexical commands that block line breaks and pasted formatting
  useEffect(() => {
    return mergeRegister(
      editor.registerCommand(
        INSERT_LINE_BREAK_COMMAND,
        () => true,
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        INSERT_PARAGRAPH_COMMAND,
        () => true,
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        PASTE_COMMAND,
        (event) => {
          const clipboardData =
            "clipboardData" in event ? event.clipboardData : null;

          if (!clipboardData) {
            return false;
          }

          event.preventDefault();

          return insertConstrainedText(clipboardData.getData("text/plain"));
        },
        COMMAND_PRIORITY_HIGH,
      ),
      editor.registerCommand(
        CONTROLLED_TEXT_INSERTION_COMMAND,
        function handleControlledTextInsertion(eventOrText) {
          if (typeof eventOrText !== "string") {
            return false;
          }

          return insertConstrainedText(eventOrText);
        },
        COMMAND_PRIORITY_HIGH,
      ),
    );
  }, [editor]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- Lexical update listener that trims the message to the length limit
  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      const messageLength = editorState.read(() =>
        $getRoot().getTextContentSize(),
      );

      if (messageLength <= CHAT_INPUT_MAX_LENGTH || editor.isComposing()) {
        return;
      }

      editor.update(() => {
        $selectChatInputRange(CHAT_INPUT_MAX_LENGTH, messageLength);
        const selection = $getSelection();

        if ($isRangeSelection(selection)) {
          selection.removeText();
        }
      });
    });
  }, [editor]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- DOM key and beforeinput listeners that keep typing away from Margonem's own handlers
  useEffect(() => {
    const stopKeyPressPropagation = (event: KeyboardEvent) => {
      event.stopPropagation();
    };

    const handleBeforeInput = (event: InputEvent) => {
      if (
        event.inputType === "insertParagraph" ||
        event.inputType === "insertLineBreak"
      ) {
        event.preventDefault();

        return;
      }

      if (
        event.inputType !== "insertText" ||
        event.data === null ||
        event.isComposing
      ) {
        return;
      }

      const availableLength = editor.getEditorState().read(getAvailableLength);

      if (event.data.length <= availableLength) {
        return;
      }

      event.preventDefault();
      editor.update(() => {
        insertConstrainedText(event.data ?? "");
      });
    };

    return editor.registerRootListener((rootElement, previousRootElement) => {
      previousRootElement?.removeEventListener(
        "keypress",
        stopKeyPressPropagation,
      );
      previousRootElement?.removeEventListener(
        "beforeinput",
        handleBeforeInput,
        true,
      );
      rootElement?.addEventListener("keypress", stopKeyPressPropagation);
      rootElement?.addEventListener("beforeinput", handleBeforeInput, true);
    });
  }, [editor]);

  return null;
};
