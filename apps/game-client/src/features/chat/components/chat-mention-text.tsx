import { cn } from "cn";
import type { ChatMentionSegment } from "@/features/chat/chat-mentions.helpers";
import type { FC } from "react";

type ChatMentionTextProps = {
  segments: ChatMentionSegment[];
};

export const ChatMentionText: FC<ChatMentionTextProps> = ({ segments }) => {
  return segments.map((segment, index) => {
    if (!segment.isMention) {
      return <span key={index}>{segment.text}</span>;
    }

    return (
      <span
        key={index}
        className={cn(
          "ll:rounded-sm ll:px-0.5 ll:font-semibold ll:bg-white/10",
          segment.isCurrentUserTarget &&
            "ll:bg-white/14 ll:ring-1 ll:ring-white/20",
        )}
        style={
          segment.color
            ? {
                color: `#${segment.color}`,
              }
            : undefined
        }
      >
        {segment.text}
      </span>
    );
  });
};
