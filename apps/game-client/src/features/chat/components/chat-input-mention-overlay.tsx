import type { ChatMentionSegment } from "@/features/chat/chat-mentions.helpers";
import { cn } from "cn";
import type { ReactNode, Ref } from "react";

type ChatInputMentionOverlayProps = {
  ref: Ref<HTMLSpanElement>;
  className?: string;
  color?: string;
  segments: ChatMentionSegment[];
};

export const ChatInputMentionOverlay = ({
  ref,
  className,
  color,
  segments,
}: ChatInputMentionOverlayProps) => {
  const parts: ReactNode[] = [];
  let offset = 0;

  for (const segment of segments) {
    parts.push(
      segment.isMention ? (
        <span
          key={offset}
          data-chat-mention={segment.normalizedName}
          data-chat-mention-kind={segment.kind}
          style={{ color: segment.color ? `#${segment.color}` : undefined }}
        >
          {segment.text}
        </span>
      ) : (
        <span key={offset}>{segment.text}</span>
      ),
    );
    offset += segment.text.length;
  }

  return (
    <div
      aria-hidden
      style={{ color }}
      className={cn(
        "ll:pointer-events-none ll:absolute ll:inset-y-0 ll:left-1 ll:right-1 ll:flex ll:items-center ll:overflow-hidden ll:text-foreground ll:whitespace-pre",
        className,
      )}
    >
      <span ref={ref} className="ll:block">
        {parts}
      </span>
    </div>
  );
};
