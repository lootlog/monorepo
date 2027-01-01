import { useEffect } from "react";
import { getFixedT } from "@/i18n/translation";
import { appendRuntimeSystemChatMessage } from "@/lib/margonem-runtime/adapters/game-chat-runtime-adapter";
import { useGlobalStore } from "@/store/global.store";
import { useGuildAnnouncements } from "./use-guild-announcements";

const t = getFixedT("chat");

export const useGuildAnnouncementChatLine = () => {
  const announcements = useGuildAnnouncements();

  const gameInitialized = useGlobalStore((state) =>
    Boolean(state.gameState.gameInitialized),
  );

  const lines = gameInitialized
    ? announcements.map(({ guildId, guildName, text, updatedAt }) => ({
        id: `lootlog-announcement-${guildId}-${updatedAt}`,
        text: t("guildAnnouncements.chatLine", {
          guild: guildName,
          text,
        }),
      }))
    : [];

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- appends each current announcement to Margonem's own chat, which skips ids it already holds
  useEffect(() => {
    for (const line of lines)
      appendRuntimeSystemChatMessage(line.id, line.text);
  });
};
