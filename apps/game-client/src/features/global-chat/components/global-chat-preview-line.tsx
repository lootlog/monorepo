import { useState } from "react";
import { Globe } from "lucide-react";
import type { GlobalChatMessage } from "@lootlog/schema/chat";
import { useAutoClose } from "@/hooks/ui/use-auto-close";
import { getFixedT } from "@/i18n/translation";
import type { GlobalChatChannel } from "@/store/global-chat.store";
import { getGlobalChatSenderColor } from "../global-chat.helpers";
import { openGlobalChatReply } from "../open-global-chat-reply";

const t = getFixedT("globalChat");

const PREVIEW_SECONDS = 6;

export const GlobalChatPreviewLine = ({
  message,
  channel,
  onClose,
}: {
  message: GlobalChatMessage;
  channel: GlobalChatChannel;
  onClose: () => void;
}) => {
  const [leaving, setLeaving] = useState(false);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  useAutoClose(hover || focused || leaving, PREVIEW_SECONDS, () =>
    setLeaving(true),
  );
  useAutoClose(!leaving, 0.16, onClose);

  return (
    <div className={leaving ? "ll-notice-exit" : "ll-global-preview-enter"}>
      <div className="ll:line-clamp-2 ll:wrap-anywhere">
        <button
          type="button"
          className="ll-custom-cursor-pointer ll:[text-shadow:inherit] ll:pointer-events-auto ll:inline-flex ll:items-center ll:gap-1 ll:p-0 ll:align-baseline ll:text-[#ffdb58] ll:hover:underline ll:focus-visible:outline-2 ll:focus-visible:-outline-offset-2 ll:focus-visible:outline-white"
          aria-label={t("previewReply", { author: message.displayName })}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(event) => {
            event.stopPropagation();

            if (event.key === "Escape") onClose();
          }}
          onClick={(event) => {
            event.stopPropagation();
            openGlobalChatReply(channel);
          }}
        >
          <Globe
            aria-hidden
            className="ll:size-3.5 ll:text-sky-300 ll:drop-shadow-md"
          />
          {t("window.title")}
        </button>{" "}
        <span style={{ color: getGlobalChatSenderColor(message) }}>
          {message.displayName}:{" "}
        </span>
        {message.message}
      </div>
    </div>
  );
};
