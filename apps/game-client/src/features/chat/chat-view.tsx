import { ChatFilterSwitcher } from "./components/chat-filter-switcher";
import { getFixedT } from "@/i18n/translation";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { UserscriptUpdateNotice } from "@/components/userscript-update-notice";
import { ChatViewHeader } from "./components/chat-view-header";
import { ChatComposeArea } from "./components/chat-compose-area";
import { ChatMessageList } from "./components/chat-message-list";
import { ChatWindowActions } from "./components/chat-window-actions";
import { ChatGatheringBar } from "./components/chat-gathering-bar";
import { OrganizationAnnouncementsBanner } from "@/features/organization-announcements/organization-announcements-banner";
import { useChatMessageDeletion } from "./hooks/use-chat-message-deletion";
import { useChatReadStateReconciliation } from "./hooks/use-chat-read-state-reconciliation";
import { useChatGuildData } from "./hooks/use-chat-guild-data";
import { getGuildIds, getGuildNamesById } from "@/lib/api/generated-helpers";
import type {
  ChatMessageResponseDto as ChatMessageType,
  MemberSummaryResponseDto as GuildMember,
} from "@lootlog/client/main";
import { type ChatFilter, useChatStore } from "@/store/chat.store";
import { useGameStore } from "@/store/game.store";
import { useWindowsStore } from "@/store/windows.store";
import {
  getReadChatMessageIds,
  getChatRenderableMessages,
  getCurrentChatMessages,
  getNextSelectedGuildId,
} from "./chat.helpers";
import {
  canReplyToChatMessage,
  resolveChatReplyNames,
} from "./chat-reply.helpers";
import {
  useChatAppearanceSettings,
  useNpcTypeColors,
} from "@/lib/settings-persistence/use-appearance-settings";
import { useHiddenNpcTypes } from "@/features/chat/hooks/use-hidden-npc-types";
import { AsyncContent } from "@/components/async-content";
import { ChatConnectionStatus } from "./components/chat-connection-status";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";
import { useGuildsAllowing } from "@/hooks/api/use-guilds-allowing";
import { Capability } from "@lootlog/schema/permissions";
import { NoLootlogEmptyState } from "@/components/no-lootlog-empty-state";
import {
  getChatUnreadSummary,
  getUnreadGuildIds,
  markChatMessagesRead,
  type ChatReadState,
} from "./chat-read-state";
import type { ChatScrollPosition } from "./hooks/use-transcript-follow";

const t = getFixedT("chat");

interface ChatViewProps {
  isOpen: boolean;
  selectedGuildId: string;
  setSelectedGuildId: (guildId: string) => void;
  readState: ChatReadState;
  setReadState: (update: (state: ChatReadState) => ChatReadState) => void;
  getPosition: (key: string) => ChatScrollPosition | undefined;
  savePosition: (key: string, position: ChatScrollPosition) => void;
}

type ChatAsyncStateInput = {
  chatInitialError: unknown;
  chatInitialLoading: boolean;
  chatRefreshing: boolean;
  failedGuildCount: number;
  guildsError: unknown;
  guildsFetching: boolean;
  guildsLoading: boolean;
  hasMessagesResponse: boolean;
  preferencesError: unknown;
  preferencesLoading: boolean;
  selectedGuildId: string;
  visibleGuildCount?: number;
};

const resolveChatAsyncState = ({
  chatInitialError,
  chatInitialLoading,
  chatRefreshing,
  failedGuildCount,
  guildsError,
  guildsFetching,
  guildsLoading,
  hasMessagesResponse,
  preferencesError,
  preferencesLoading,
  selectedGuildId,
  visibleGuildCount,
}: ChatAsyncStateInput) => {
  const guildsLoaded = visibleGuildCount !== undefined;

  const waitingForGuildSelection =
    guildsLoaded && visibleGuildCount > 0 && !selectedGuildId;

  const initialLoading = guildsLoaded
    ? waitingForGuildSelection || chatInitialLoading
    : guildsLoading || preferencesLoading || chatInitialLoading;

  const initialError = guildsLoaded
    ? chatInitialError
    : (guildsError ?? preferencesError);

  const partialError =
    (guildsLoaded && Boolean(guildsError)) || failedGuildCount > 0;

  const refreshing = guildsLoaded
    ? guildsFetching || (hasMessagesResponse && chatRefreshing)
    : hasMessagesResponse && chatRefreshing;

  return {
    initialError,
    initialLoading,
    partialError,
    refreshing,
  };
};

const withoutGuilds = <Guild extends { readonly id: string }>(
  guilds: Guild[],
  joinedGuildIds: string,
): Guild[] => {
  if (!joinedGuildIds) return guilds;

  const hidden = new Set(joinedGuildIds.split("\n"));

  return guilds.filter(({ id }) => !hidden.has(id));
};

const resolveChatGuildTargets = (
  selectedGuildId: string,
  visibleGuilds:
    | ReturnType<typeof useLootlogGuilds>["visibleGuilds"]
    | undefined,
) => ({
  effectiveSelectedGuildId: visibleGuilds?.length === 0 ? "" : selectedGuildId,
  resolvedComposeGuildId: visibleGuilds?.some(
    (guild) => guild.id === selectedGuildId,
  )
    ? selectedGuildId
    : "",
});

type ChatGuildData = ReturnType<typeof useChatGuildData>;

const useChatTranscript = (
  messagesByGuildId: ChatGuildData["messagesByGuildId"],
  membersByGuildId: ChatGuildData["membersByGuildId"],
  effectiveSelectedGuildId: string,
  effectiveFilter: ChatFilter,
) => {
  const { hiddenNpcTypes } = useHiddenNpcTypes();

  const { messages, groups } = getCurrentChatMessages(
    messagesByGuildId,
    effectiveSelectedGuildId,
    effectiveFilter,
    hiddenNpcTypes,
  );

  const currentMessages = resolveChatReplyNames(
    messages,
    messagesByGuildId,
    membersByGuildId,
  );

  const currentRenderableMessages = getChatRenderableMessages(currentMessages);

  return { hiddenNpcTypes, groups, currentRenderableMessages };
};

export const ChatView = ({
  isOpen,
  selectedGuildId: storedSelectedGuildId,
  setSelectedGuildId,
  readState,
  setReadState,
  getPosition,
  savePosition,
}: ChatViewProps) => {
  const {
    areVisibleGuildsResolved,
    guildsQuery,
    hasNoGuilds,
    preferencesQuery: preferences,
    visibleGuilds: resolvedVisibleGuilds,
  } = useLootlogGuilds();

  const { npcTypeColors } = useNpcTypeColors();
  const { chatAppearance } = useChatAppearanceSettings();

  const filtersVisible = useChatStore((state) => state.filtersVisible);
  const chatFilter = useChatStore((state) => state.chatFilter);

  const currentCharacterNick = useGameStore(
    (state) => state.game?.hero.name ?? "",
  );

  const characterId = useGameStore(
    (state) => state.game?.hero.characterId ?? "",
  );

  const world = useGameStore((state) => state.game?.world ?? "");

  const {
    error: guildsError,
    isFetching: guildsFetching,
    isLoading: guildsLoading,
    refetch: refetchGuilds,
  } = guildsQuery;

  const chatAccess = useGuildsAllowing(getGuildIds(resolvedVisibleGuilds), [
    Capability.LOOTLOG_CHAT_READ,
  ]);

  const unreadableGuildIds = getGuildIds(resolvedVisibleGuilds)
    .filter((id) => !chatAccess.allowed.has(id) && !chatAccess.pending.has(id))
    .join("\n");

  const visibleGuilds = areVisibleGuildsResolved
    ? withoutGuilds(resolvedVisibleGuilds, unreadableGuildIds)
    : undefined;

  const selectedGuildId =
    getNextSelectedGuildId(storedSelectedGuildId, visibleGuilds) ??
    storedSelectedGuildId;

  const { effectiveSelectedGuildId, resolvedComposeGuildId } =
    resolveChatGuildTargets(selectedGuildId, visibleGuilds);

  const {
    failedGuildIds,
    hasMessagesResponse,
    error: chatInitialError,
    initialLoading: chatInitialLoading,
    membersByGuildId,
    mentionContextsByGuildId,
    messagesByGuildId,
    refreshing: chatRefreshing,
    retry: retryFailed,
  } = useChatGuildData({
    currentCharacterNick,
    guilds: visibleGuilds,
    selectedGuildId: effectiveSelectedGuildId,
  });

  const effectiveFilter = filtersVisible ? chatFilter : "all";

  const { hiddenNpcTypes, groups, currentRenderableMessages } =
    useChatTranscript(
      messagesByGuildId,
      membersByGuildId,
      effectiveSelectedGuildId,
      effectiveFilter,
    );

  useChatReadStateReconciliation({
    visibleGuilds,
    hasMessagesResponse,
    hiddenNpcTypes,
    messagesByGuildId,
    mentionContextsByGuildId,
    failedGuildIds,
    setReadState,
  });

  const guildNamesById = getGuildNamesById(visibleGuilds);
  const unread = getChatUnreadSummary(readState, effectiveSelectedGuildId);

  const unreadGuildIds = getUnreadGuildIds(
    readState,
    (visibleGuilds ?? [])
      .map((guild) => guild.id)
      .filter(
        (id) =>
          !filtersVisible ||
          (effectiveSelectedGuildId !== "all" &&
            id !== effectiveSelectedGuildId),
      ),
  );

  const positionKey = `${world}:${characterId}:${effectiveSelectedGuildId}:${effectiveFilter}`;

  const { initialError, initialLoading, partialError, refreshing } =
    resolveChatAsyncState({
      chatInitialError,
      chatInitialLoading,
      chatRefreshing,
      failedGuildCount: failedGuildIds.length,
      guildsError,
      guildsFetching,
      guildsLoading,
      hasMessagesResponse,
      preferencesError: preferences.error,
      preferencesLoading: preferences.isLoading,
      selectedGuildId,
      visibleGuildCount: visibleGuilds?.length,
    });

  const retryChatData = () => {
    if (guildsError) void refetchGuilds();

    if (preferences.error) void preferences.refetch();
    retryFailed();
  };

  const handleReplyToMessage = (
    message: ChatMessageType,
    member?: GuildMember,
  ) => {
    if (!canReplyToChatMessage(message)) return;
    useChatStore.getState().setReplyDraft({
      guildId: message.guildId,
      messageId: message.id,
      senderNick: member?.name ?? message.characterData.nick,
      message: message.message,
      type: message.type,
    });
  };

  const { deletingMessageIds, deleteMessage: handleDeleteMessage } =
    useChatMessageDeletion();

  return (
    <ChatGatheringBar isVisible={isOpen}>
      {(gatheringBar, gatheringsMenu, ownGathering) => (
        <DraggableWindow
          isOpen={isOpen}
          id="chat"
          contentClassName="ll:-mx-1 ll:-mb-1"
          title={t("window.title")}
          titleAction={gatheringsMenu}
          onClose={() => useWindowsStore.getState().setOpen("chat", false)}
          minHeight={180}
          actions=<ChatWindowActions />
        >
          <div className="ll:flex ll:size-full ll:min-h-0 ll:flex-col">
            <ChatViewHeader
              selectedGuildId={selectedGuildId}
              onGuildChange={setSelectedGuildId}
              unreadGuildIds={unreadGuildIds}
            />
            {filtersVisible && (
              <ChatFilterSwitcher
                value={effectiveFilter}
                onValueChange={useChatStore.getState().setChatFilter}
                unread={unread}
              />
            )}
            <UserscriptUpdateNotice dismissible />
            <OrganizationAnnouncementsBanner
              selectedGuildId={effectiveSelectedGuildId}
            />
            <div className="ll:relative ll:shrink-0 ll:z-10">
              {gatheringBar}
            </div>
            <ChatConnectionStatus
              status={{
                partialError,
                hasData: hasMessagesResponse,
                refreshing,
              }}
              failedGuildCount={failedGuildIds.length}
              onRetry={retryChatData}
            />
            <div className="ll:relative ll:min-h-0 ll:flex-1 ll:overflow-hidden">
              <AsyncContent
                error={initialError}
                errorLabel={t("states.loadError")}
                isLoading={initialLoading}
                loadingLabel={t("states.loading")}
                onRetry={retryChatData}
                retryLabel={t("actions.retry", { ns: "common" })}
              >
                {hasNoGuilds ? (
                  <NoLootlogEmptyState />
                ) : (
                  <ChatMessageList
                    key={positionKey}
                    appearance={chatAppearance}
                    npcTypeColors={npcTypeColors}
                    ariaLabel={t("window.title")}
                    emptyStateTitle={t(`emptyState.${effectiveFilter}.title`)}
                    emptyStateDescription={t(
                      `emptyState.${effectiveFilter}.description`,
                    )}
                    guildNamesById={guildNamesById}
                    membersByGuildId={membersByGuildId}
                    mentionContextsByGuildId={mentionContextsByGuildId}
                    onReplyToMessage={handleReplyToMessage}
                    onDeleteMessage={handleDeleteMessage}
                    deletingMessageIds={deletingMessageIds}
                    renderables={currentRenderableMessages}
                    selectedGuildId={effectiveSelectedGuildId}
                    isActive={isOpen}
                    unreadIds={unread.ids}
                    onMessagesSeen={(ids, atEnd) =>
                      setReadState((current) =>
                        markChatMessagesRead(
                          current,
                          getReadChatMessageIds(groups, ids, atEnd),
                        ),
                      )
                    }
                    position={getPosition(positionKey)}
                    onPositionChange={(position) => {
                      savePosition(positionKey, position);
                    }}
                  />
                )}
              </AsyncContent>
            </div>
            <ChatComposeArea
              guildId={resolvedComposeGuildId}
              ownGathering={ownGathering}
            />
          </div>
        </DraggableWindow>
      )}
    </ChatGatheringBar>
  );
};
