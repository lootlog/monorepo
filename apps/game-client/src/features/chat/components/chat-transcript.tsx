import {
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerVisibility,
} from "@shadcn/react/message-scroller";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { getFixedT } from "@/i18n/translation";
import {
  CHAT_APPEARANCE_READABLE_PRESET,
  type ChatAppearanceSettings,
} from "@lootlog/schema/chat-appearance";
import type { NpcTypeColors } from "@lootlog/schema/npc-appearance";
import type {
  ChatMessageResponseDto,
  MemberSummaryResponseDto as GuildMember,
} from "@lootlog/client/main";
import { EmptyState } from "@/components/empty-state";
import type { useChatGuildData } from "../hooks/use-chat-guild-data";
import {
  getMessageRows,
  getViewportPosition,
  isTranscriptAtEnd,
} from "../hooks/use-transcript-follow";
import type { ChatRenderableMessage } from "../chat.helpers";
import { hasChatMentionToken } from "../chat-mentions.helpers";
import { subscribeToChatScrollToMessage } from "../chat-scroll-to-message";
import { ChatTranscriptPopups } from "./chat-transcript-popups";
import { ChatTranscriptRow } from "./chat-transcript-row";
import { ChatTranscriptViewport } from "./chat-transcript-viewport";
import { useTranscriptWindow } from "../hooks/use-transcript-window";

const t = getFixedT("chat");

export type ChatScrollPosition = {
  atEnd: boolean;
  messageId?: string;
  offset: number;
};

type ChatGuildData = ReturnType<typeof useChatGuildData>;

export type ChatTranscriptProps = {
  appearance?: ChatAppearanceSettings;
  npcTypeColors?: NpcTypeColors;
  ariaLabel: string;
  emptyStateTitle: string;
  emptyStateDescription?: string;
  guildNamesById: Record<string, string>;
  membersByGuildId: ChatGuildData["membersByGuildId"];
  mentionContextsByGuildId: ChatGuildData["mentionContextsByGuildId"];
  onReplyToMessage: (
    message: ChatMessageResponseDto,
    member?: GuildMember,
  ) => void;
  onDeleteMessage?: (message: ChatMessageResponseDto) => void;
  deletingMessageIds?: ReadonlySet<string>;
  renderables: ChatRenderableMessage[];
  selectedGuildId: string;
  isActive?: boolean;
  unreadIds?: ReadonlySet<string>;
  onMessagesSeen?: (ids: string[], atEnd: boolean) => void;
  position?: ChatScrollPosition;
  onPositionChange?: (position: ChatScrollPosition) => void;
};

const noopDeleteMessage = () => undefined;

const findMessageRowIndex = (
  renderables: readonly ChatRenderableMessage[],
  messageId: string,
) =>
  renderables.findIndex(
    (item) =>
      item.kind !== "date-divider" &&
      (item.message.id === messageId ||
        (item.kind === "npc-group" && item.messageIds.includes(messageId))),
  );

export const ChatTranscript = ({
  appearance = CHAT_APPEARANCE_READABLE_PRESET,
  npcTypeColors,
  ariaLabel,
  emptyStateTitle,
  emptyStateDescription,
  guildNamesById,
  membersByGuildId,
  mentionContextsByGuildId,
  onReplyToMessage,
  onDeleteMessage = noopDeleteMessage,
  deletingMessageIds,
  renderables,
  selectedGuildId,
  isActive = true,
  unreadIds,
  onMessagesSeen,
  position,
  onPositionChange,
}: ChatTranscriptProps) => {
  const { scrollToMessage } = useMessageScroller();
  const { end } = useMessageScrollerScrollable();
  const { visibleMessageIds } = useMessageScrollerVisibility();
  const viewport = useRef<HTMLDivElement>(null);

  const [highlightedMessageId, setHighlightedMessageId] = useState<
    string | null
  >(null);

  const highlightTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- clears the message highlight timer on unmount
  useEffect(() => () => clearTimeout(highlightTimer.current), []);
  const [initialPosition] = useState(position);
  const restored = useRef(false);
  const isEmpty = renderables.length === 0;

  const savedMessageId =
    initialPosition?.atEnd === false ? initialPosition.messageId : undefined;

  const transcriptWindow = useTranscriptWindow(
    renderables,
    savedMessageId === undefined
      ? -1
      : findMessageRowIndex(renderables, savedMessageId),
  );

  const pendingJumpId = useRef<string | null>(null);

  const scrollToRow = (messageId: string) => {
    if (!scrollToMessage(messageId, { align: "center", behavior: "instant" }))
      return;

    clearTimeout(highlightTimer.current);
    setHighlightedMessageId(messageId);
    highlightTimer.current = setTimeout(
      () => setHighlightedMessageId(null),
      1500,
    );
  };

  const jump = useEffectEvent((messageId: string) => {
    const index = findMessageRowIndex(renderables, messageId);
    const row = renderables[index];

    if (!row || row.kind === "date-divider") return;

    if (transcriptWindow.reveal(index)) pendingJumpId.current = row.message.id;
    else scrollToRow(row.message.id);
  });

  const finishJump = useEffectEvent(() => {
    const messageId = pendingJumpId.current;

    if (messageId === null) return;
    pendingJumpId.current = null;
    scrollToRow(messageId);
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- finishes a pending jump on the next animation frame after rows render
  useEffect(() => {
    if (pendingJumpId.current === null) return;
    const frame = requestAnimationFrame(finishJump);

    return () => cancelAnimationFrame(frame);
  }, [transcriptWindow.rows.length]);

  const observeVisible = useEffectEvent(() => {
    if (
      unreadIds?.size === 0 ||
      !restored.current ||
      !isActive ||
      document.visibilityState === "hidden" ||
      !viewport.current
    )
      return;
    const box = viewport.current.getBoundingClientRect();

    if (box.height === 0 || box.width === 0) return;
    const candidates = new Set(visibleMessageIds);

    const visible = new Set(
      getMessageRows(viewport.current).flatMap((element) => {
        const id = element.dataset.messageId;

        if (id === undefined || !candidates.has(id)) return [];
        const row = element.getBoundingClientRect();

        return row.bottom > box.top && row.top < box.bottom ? [id] : [];
      }),
    );

    const ids = renderables.flatMap((row) => {
      if (row.kind === "date-divider" || !visible.has(row.message.id))
        return [];

      return row.kind === "npc-group" ? row.messageIds : [row.message.id];
    });

    if (ids.length > 0)
      onMessagesSeen?.(ids, isTranscriptAtEnd(viewport.current));
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- visibility listener that marks the visible messages read
  useEffect(() => {
    observeVisible();
    document.addEventListener("visibilitychange", observeVisible);

    return () =>
      document.removeEventListener("visibilitychange", observeVisible);
  }, [isActive, visibleMessageIds, unreadIds, end]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- restores the saved scroll position on the next animation frame
  useLayoutEffect(() => {
    if (isEmpty || restored.current) return;

    const frame = requestAnimationFrame(() => {
      restored.current = true;
      const saved = initialPosition;

      if (saved?.atEnd === false && saved.messageId) {
        scrollToMessage(saved.messageId, {
          align: "start",
          scrollMargin: saved.offset,
          behavior: "instant",
        });
      }

      observeVisible();
    });

    return () => cancelAnimationFrame(frame);
  }, [initialPosition, isEmpty, scrollToMessage]);

  const savePosition = () => {
    if (!restored.current || !isActive || !viewport.current) return;
    onPositionChange?.(getViewportPosition(viewport.current));
  };

  const revealOlderNearStart = () => {
    const element = viewport.current;

    if (
      transcriptWindow.hasOlder &&
      element &&
      element.scrollTop <= element.clientHeight
    )
      transcriptWindow.revealOlder();
  };

  const fillViewport = useEffectEvent(() => {
    const element = viewport.current;

    if (
      transcriptWindow.hasOlder &&
      element &&
      element.clientHeight > 0 &&
      element.scrollHeight <= element.clientHeight
    )
      transcriptWindow.revealOlder();
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- loads more rows until the transcript fills its viewport
  useEffect(() => {
    fillViewport();
  }, [transcriptWindow.rows.length]);

  const savePositionFromEffect = useEffectEvent(savePosition);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- saves the scroll position to the chat store
  useEffect(() => {
    savePositionFromEffect();
  }, [end, visibleMessageIds, isActive]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- window event subscription that jumps to a requested message
  useEffect(
    () =>
      subscribeToChatScrollToMessage((event) => {
        if (isActive) jump(event.detail.messageId);
      }),
    [isActive],
  );

  return (
    <ChatTranscriptViewport
      viewport={viewport}
      ariaLabel={ariaLabel}
      latestLabel={t("navigation.latest")}
      fontScalePercent={appearance.fontScalePercent}
      empty={
        isEmpty ? (
          <EmptyState
            description={emptyStateDescription}
            title={emptyStateTitle}
          />
        ) : null
      }
      selectableText
      onScroll={() => {
        savePosition();
        revealOlderNearStart();
      }}
      popups={ChatTranscriptPopups}
    >
      {transcriptWindow.rows.map((row) => {
        const message = row.kind === "date-divider" ? null : row.message;

        return (
          <ChatTranscriptRow
            key={row.key}
            row={row}
            highlighted={
              isActive &&
              message !== null &&
              message.id === highlightedMessageId
            }
            appearance={appearance}
            npcTypeColors={npcTypeColors}
            all={selectedGuildId === "all"}
            guildName={message ? guildNamesById[message.guildId] : undefined}
            member={
              message
                ? membersByGuildId[message.guildId]?.[message.senderId]
                : undefined
            }
            mentionContext={
              row.kind === "message" && hasChatMentionToken(row.message.message)
                ? mentionContextsByGuildId[row.message.guildId]
                : undefined
            }
            isDeleting={
              message ? (deletingMessageIds?.has(message.id) ?? false) : false
            }
            onReplyToMessage={onReplyToMessage}
            onDeleteMessage={onDeleteMessage}
          />
        );
      })}
    </ChatTranscriptViewport>
  );
};
