import { useState } from "react";
import type { GlobalChatMessage } from "@lootlog/schema/chat";
import { toWorldOption } from "@/components/world-combobox";
import { useAutoClose } from "@/hooks/ui/use-auto-close";
import { getGlobalChatSenderColor } from "../global-chat.helpers";

const PREVIEW_SECONDS = 12;

export const GlobalChatPreviewLine = ({
  message,
  paused,
  onClose,
}: {
  message: GlobalChatMessage;
  paused: boolean;
  onClose: () => void;
}) => {
  const [leaving, setLeaving] = useState(false);
  useAutoClose(paused || leaving, PREVIEW_SECONDS, () => setLeaving(true));
  useAutoClose(!leaving, 0.16, onClose);

  return (
    <span className={leaving ? "ll-notice-exit ll:w-full" : "ll:w-full"}>
      <span className="ll:line-clamp-3 ll:wrap-anywhere">
        {!message.world && message.originWorld ? (
          <span className="ll:mr-1 ll:text-[10px] ll:text-white/75">
            {toWorldOption(message.originWorld).label}
          </span>
        ) : null}
        <strong style={{ color: getGlobalChatSenderColor(message) }}>
          {message.displayName}:{" "}
        </strong>
        {message.message}
      </span>
    </span>
  );
};
