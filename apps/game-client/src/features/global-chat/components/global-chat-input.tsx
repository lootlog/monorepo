import { useLayoutEffect, useRef, useState } from "react";
import { getFixedT } from "@/i18n/translation";
import { Loader2, Megaphone } from "lucide-react";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { getApiErrorStatus } from "@lootlog/client/transport";
import {
  useSendGlobalChatMessage,
  type GlobalChatMessageResponse,
  type GlobalChatViewer,
  type SendGlobalChatMessageRequest,
} from "@lootlog/client/main";
import { GLOBAL_CHAT_MESSAGE_MAX_LENGTH } from "@lootlog/schema/chat";
import { WindowFooter } from "@/components/draggable-window/window-footer";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { toWorldOption } from "@/components/world-combobox";
import { useGameStore } from "@/store/game.store";
import {
  getGlobalChatWorld,
  useGlobalChatStore,
  type GlobalChatChannel,
} from "@/store/global-chat.store";
import { useWindowsStore } from "@/store/windows.store";
import { format } from "@/utils/local-date";

const t = getFixedT("globalChat");

type GlobalChatInputProps = {
  channel: GlobalChatChannel;
  viewer: GlobalChatViewer | undefined;
  onSent: (message: GlobalChatMessageResponse) => void;
  onRefused: () => void;
};

const sendErrorKey = (status: number | undefined) => {
  if (status === 403) return "errors.muted";

  if (status === 404) return "errors.channelGone";

  if (status === 429) return "errors.rateLimited";

  return "errors.sendFailed";
};

export const GlobalChatInput = ({
  channel,
  viewer,
  onSent,
  onRefused,
}: GlobalChatInputProps) => {
  const [draft, setDraft] = useState("");
  const [allWorlds, setAllWorlds] = useState(false);
  const currentWorld = useGameStore((state) => state.game?.world);
  const world = getGlobalChatWorld(channel);
  const message = draft.trim();
  const muted = viewer?.muted ?? false;
  const isAdmin = viewer?.isAdmin ?? false;
  const inputRef = useRef<HTMLInputElement>(null);
  const replyChannel = useGlobalChatStore((state) => state.replyChannel);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- focuses the reply field once if the player is still entering this dialog after channel loading
  useLayoutEffect(() => {
    if (replyChannel === null) return;
    useGlobalChatStore.setState({ replyChannel: null });
    const input = inputRef.current;

    if (!input || input.disabled || replyChannel !== channel) return;

    if (
      useWindowsStore.getState().focusRequest?.windowId === "global-chat" ||
      input.closest('[role="dialog"]') === document.activeElement
    ) {
      input.focus({ preventScroll: true });
    }
  }, [channel, replyChannel]);

  const { mutate, isPending } = useSendGlobalChatMessage({
    mutation: {
      onSuccess: (sent) => {
        onSent(sent);
        setDraft("");
        setAllWorlds(false);
      },
      onError: (error) => {
        const status = getApiErrorStatus(error);

        showRuntimeMessage(t(sendErrorKey(status)));

        if (status === 403) onRefused();
      },
    },
  });

  const placeholder = muted
    ? viewer?.mutedUntil
      ? t("input.mutedUntil", {
          date: format(new Date(viewer.mutedUntil), "dd.MM.yyyy HH:mm"),
        })
      : t("input.mutedPermanently")
    : allWorlds
      ? t("input.allWorldsPlaceholder")
      : world === undefined
        ? t("input.sharedPlaceholder")
        : t("input.worldPlaceholder", { world: toWorldOption(world).label });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        if (!message || isPending || muted) return;
        const data: SendGlobalChatMessageRequest = { message };

        if (world !== undefined) data.world = world;
        else if (currentWorld) data.originWorld = currentWorld;

        if (isAdmin && allWorlds) data.allWorlds = true;
        mutate({ data });
      }}
    >
      <WindowFooter className="ll:relative" rowClassName="ll:pl-1 ll:pr-0.5">
        <Input
          ref={inputRef}
          variant="borderless"
          value={draft}
          readOnly={isPending}
          disabled={muted}
          maxLength={GLOBAL_CHAT_MESSAGE_MAX_LENGTH}
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          className="ll:h-full ll:flex-1 ll:px-1 ll:pt-0 ll:text-xs ll:leading-[14px]"
          onChange={(event) => setDraft(event.target.value)}
        />
        {isPending ? (
          <Loader2
            aria-label={t("input.pending")}
            className="ll:pointer-events-none ll:size-3.5 ll:shrink-0 ll:animate-spin ll:motion-reduce:animate-none"
          />
        ) : null}
        {isAdmin ? (
          <IconButton
            label={t("input.allWorlds")}
            active={allWorlds}
            disabled={muted || isPending}
            onClick={() => setAllWorlds((current) => !current)}
          >
            <Megaphone aria-hidden className="ll:size-3.5" />
          </IconButton>
        ) : null}
      </WindowFooter>
    </form>
  );
};
