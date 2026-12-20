import { cn } from "cn";
import { Reply } from "lucide-react";
import type { FC } from "react";
import {
  getChatReplySnippet,
  getChatReplyText,
} from "@/features/chat/chat-reply.helpers";
import type { ChatReplyDraft } from "@/store/chat.store";

type ChatReplyPreviewTextProps = {
  reply: Pick<ChatReplyDraft, "senderNick" | "message" | "type">;
  compact: boolean;
};

const DETAIL_TEXT_CLASS_NAME =
  "ll:min-w-0 ll:text-[length:var(--ll-chat-detail-font-size,10px)] ll:leading-[var(--ll-chat-detail-line-height,13px)]";

export const ChatReplyPreviewText: FC<ChatReplyPreviewTextProps> = ({
  reply,
  compact,
}) => {
  if (compact) {
    return (
      <>
        <Reply
          aria-hidden
          size={12}
          strokeWidth={1.5}
          className="ll:inline-block ll:align-text-bottom ll:mr-1 ll:text-muted-foreground"
        />
        <span
          className={cn(
            DETAIL_TEXT_CLASS_NAME,
            "ll:truncate ll:font-semibold ll:text-foreground ll:inline-block ll:align-bottom ll:max-w-[35%] ll:mr-1",
          )}
        >
          {reply.senderNick}:
        </span>
        <span
          className={cn(
            DETAIL_TEXT_CLASS_NAME,
            "ll:max-w-full ll:font-normal ll:text-foreground/80 ll:whitespace-pre-wrap ll:[overflow-wrap:anywhere]",
          )}
        >
          {getChatReplyText(reply)}
        </span>
      </>
    );
  }

  return (
    <>
      <span
        className={cn(
          DETAIL_TEXT_CLASS_NAME,
          "ll:truncate ll:font-semibold ll:text-foreground ll:w-full ll:max-w-full",
        )}
      >
        {reply.senderNick}
      </span>
      <span
        className={cn(
          DETAIL_TEXT_CLASS_NAME,
          "ll:max-w-full ll:font-normal ll:text-foreground/80 ll:w-full ll:whitespace-pre-wrap ll:break-words",
        )}
      >
        {getChatReplySnippet(reply)}
      </span>
    </>
  );
};
