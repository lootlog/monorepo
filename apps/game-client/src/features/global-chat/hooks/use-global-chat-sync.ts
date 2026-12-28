import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { GlobalChatMessage, GlobalChatStats } from "@lootlog/schema/chat";
import { useSocket } from "@/contexts/socket-context";
import { useAccessibleGuilds } from "@/hooks/api/use-accessible-guilds";
import {
  getGlobalChatChannel,
  useGlobalChatStore,
  type GlobalChatChannel,
} from "@/store/global-chat.store";
import { useMobileMode } from "@/hooks/ui/use-mobile-mode";
import { useWindowOpen } from "@/hooks/ui/use-window-open";
import {
  appendGlobalChatMessage,
  fromDeliveredGlobalChatMessage,
  removeGlobalChatMessage,
  setGlobalChatPinned,
  type GlobalChatPages,
} from "../global-chat.helpers";
import { useGlobalChatChannel } from "./use-global-chat-channel";
import { getGlobalChatMessagesQueryKey } from "./use-global-chat";

const MAX_VISIBLE_PREVIEWS = 2;

const PREVIEW_WINDOW_MS = 30_000;

const MAX_PREVIEWS_PER_WINDOW = 3;

export const useGlobalChatSync = () => {
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const isMember = (useAccessibleGuilds().data?.length ?? 0) > 0;
  const { channel } = useGlobalChatChannel({ loadWorlds: false });
  const windowOpen = useWindowOpen("global-chat");
  const clearUnread = useGlobalChatStore((state) => state.clearUnread);

  const enabled = useGlobalChatStore((state) => state.previewEnabled);
  const { isMobile } = useMobileMode();

  const previewChannel =
    isMember && enabled && !windowOpen && !isMobile ? channel : null;

  const [messages, setMessages] = useState<GlobalChatMessage[]>([]);

  const recentPreviews = useRef<{ id: string; at: number }[]>([]);
  const [first] = messages;

  if (first && getGlobalChatChannel(first.world) !== previewChannel) {
    setMessages([]);
  }

  const dismiss = (id: string) => {
    setMessages((current) => current.filter((entry) => entry.id !== id));
  };

  const onArrival = useEffectEvent((message: GlobalChatMessage) => {
    if (windowOpen || getGlobalChatChannel(message.world) !== channel) return;
    const now = performance.now();

    const recent = recentPreviews.current.filter(
      ({ at }) => now - at < PREVIEW_WINDOW_MS,
    );

    if (recent.some(({ id }) => id === message.id)) return;
    useGlobalChatStore.getState().addUnread();

    if (previewChannel === null || recent.length >= MAX_PREVIEWS_PER_WINDOW)
      return;

    recentPreviews.current = [...recent, { id: message.id, at: now }];
    setMessages((current) =>
      [...current.filter((entry) => entry.id !== message.id), message].slice(
        -MAX_VISIBLE_PREVIEWS,
      ),
    );
  });

  const onRemoval = useEffectEvent(dismiss);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- clears the unread counter in its store while the chat window is open
  useEffect(() => {
    if (windowOpen) clearUnread();
  }, [windowOpen, clearUnread]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listeners and channel follow for the global chat
  useEffect(() => {
    if (!socket || !isMember) return;

    const update = (
      world: string | undefined,
      change: (
        data: GlobalChatPages | undefined,
      ) => GlobalChatPages | undefined,
    ) =>
      queryClient.setQueryData<GlobalChatPages>(
        getGlobalChatMessagesQueryKey(getGlobalChatChannel(world)),
        change,
      );

    const onMessage = (message: GlobalChatMessage) => {
      update(message.world, (data) =>
        appendGlobalChatMessage(data, fromDeliveredGlobalChatMessage(message)),
      );

      onArrival(message);
    };

    const onDeleted = ({ world, id }: { world?: string; id: string }) => {
      update(world, (data) => removeGlobalChatMessage(data, id));

      if (getGlobalChatChannel(world) === channel) onRemoval(id);
    };

    const onPinned = ({
      world,
      message,
    }: {
      world?: string;
      message: GlobalChatMessage | null;
    }) => {
      update(world, (data) => setGlobalChatPinned(data, message));
    };

    const onStats = (stats: GlobalChatStats) => {
      if (getGlobalChatChannel(stats.world) === channel)
        useGlobalChatStore.getState().setStats(stats);
    };

    const onSubscribed = (subscribed: GlobalChatChannel) => {
      void queryClient.invalidateQueries({
        queryKey: getGlobalChatMessagesQueryKey(subscribed),
      });
    };

    socket.on("global-chat.created", onMessage);
    socket.on("global-chat.deleted", onDeleted);
    socket.on("global-chat.pinned", onPinned);
    socket.on("global-chat.stats", onStats);
    socket.on("global-chat.subscribed", onSubscribed);
    socket.followGlobalChat(channel);

    return () => {
      socket.followGlobalChat(undefined);
      socket.off("global-chat.created", onMessage);
      socket.off("global-chat.deleted", onDeleted);
      socket.off("global-chat.pinned", onPinned);
      socket.off("global-chat.stats", onStats);
      socket.off("global-chat.subscribed", onSubscribed);
    };
  }, [socket, queryClient, channel, isMember]);

  return { messages, channel, dismiss };
};
