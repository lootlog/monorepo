import { useEffect } from "react";
import { useTranslation } from "@/i18n/translation";
import { appendRuntimeSystemChatMessage } from "@/lib/margonem-runtime/adapters/game-chat-runtime-adapter";
import { useGlobalStore } from "@/store/global.store";
import { useOrganizationAnnouncements } from "./use-organization-announcements";

export const useOrganizationAnnouncementChatLine = () => {
  const { t } = useTranslation("chat");
  const announcements = useOrganizationAnnouncements();

  const gameInitialized = useGlobalStore((state) =>
    Boolean(state.gameState.gameInitialized),
  );

  const lines = gameInitialized
    ? announcements.map(({ guildId, guildName, text, updatedAt }) => ({
        id: `lootlog-announcement-${guildId}-${updatedAt}`,
        text: t("organizationAnnouncements.chatLine", {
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
