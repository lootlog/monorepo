import { Globe, Reply } from "lucide-react";
import { useState } from "react";
import type { GlobalChatMessage } from "@lootlog/schema/chat";
import { toWorldOption } from "@/components/world-combobox";
import { getFixedT } from "@/i18n/translation";
import type { GlobalChatChannel } from "@/store/global-chat.store";
import { useGlobalChatPreviewPlacement } from "../hooks/use-global-chat-preview-placement";
import { openGlobalChatReply } from "../open-global-chat-reply";
import { GlobalChatPreviewLine } from "./global-chat-preview-line";

const t = getFixedT("globalChat");

export const GlobalChatPreviewCard = ({
  messages,
  channel,
  dismiss,
}: {
  messages: GlobalChatMessage[];
  channel: GlobalChatChannel;
  dismiss: (id: string) => void;
}) => {
  const placement = useGlobalChatPreviewPlacement();
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <button
      type="button"
      style={placement}
      className="ll:pointer-events-auto ll:flex ll-custom-cursor-pointer ll:flex-col ll:gap-1 ll:rounded-md ll:border ll:border-white/20 ll:bg-black/80 ll:px-2 ll:py-1.5 ll:text-left ll:text-xs ll:leading-4 ll:text-white ll:shadow-md ll:hover:bg-black/90 ll:focus-visible:outline-2 ll:focus-visible:outline-white"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        event.stopPropagation();

        if (event.key === "Escape") messages.forEach(({ id }) => dismiss(id));
      }}
      onClick={(event) => {
        event.stopPropagation();
        openGlobalChatReply(channel);
      }}
    >
      <span className="ll:flex ll:w-full ll:items-center ll:gap-1 ll:text-white/80">
        <Globe aria-hidden className="ll:size-3 ll:shrink-0" />
        <span className="ll:truncate">
          {t("window.title")}
          {channel && ` · ${toWorldOption(channel).label}`}
        </span>
        <Reply aria-hidden className="ll:ml-auto ll:size-3 ll:shrink-0" />
        {t("previewReply")}
      </span>
      {messages.map((message) => (
        <GlobalChatPreviewLine
          key={message.id}
          message={message}
          paused={hover || focused}
          onClose={() => dismiss(message.id)}
        />
      ))}
    </button>
  );
};
