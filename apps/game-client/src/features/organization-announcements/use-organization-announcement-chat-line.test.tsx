import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getGuildsControllerGetGuildAnnouncementQueryKey } from "@lootlog/client/main";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import { installFakeGameChat } from "@/test/game-chat-runtime";
import {
  createSettingsDocuments,
  seedSettingsDocuments,
} from "@/test/settings-documents-fixtures";
import { useGlobalStore } from "@/store/global.store";
import { useOrganizationAnnouncementChatLine } from "./use-organization-announcement-chat-line";

const announcement = (text: string, enabled = true) => ({
  text,
  enabled,
  updatedAt: "2026-12-11T08:00:00.000Z",
});

afterEach(() => {
  useGlobalStore.setState({ gameState: { gameInitialized: false } });
});

describe("organization announcement chat line", () => {
  it.each([
    { enabled: true, expected: ["Lootlog · ogłoszenie Alpha: Zbiórka o 20"] },
    { enabled: false, expected: [] },
  ])(
    "adds visible organizations' enabled announcements to the game chat once when the account setting is $enabled",
    ({ enabled, expected }) => {
      const harness = createGuildPreferencesTest();
      harness.setPreferences({ hiddenGuildIds: ["guild-3"] });
      seedSettingsDocuments(
        harness.queryClient,
        createSettingsDocuments({
          "chat.showOrganizationAnnouncements": enabled,
        }),
      );

      for (const [guildId, value] of [
        ["guild-1", announcement("Zbiórka o 20")],
        ["guild-2", announcement("Wyłączony szkic", false)],
        ["guild-3", announcement("Ukryta organizacja")],
      ] as const)
        harness.queryClient.setQueryData(
          getGuildsControllerGetGuildAnnouncementQueryKey({ guildId }),
          value,
        );

      const { messages } = installFakeGameChat();
      useGlobalStore.setState({ gameState: { gameInitialized: true } });

      const { rerender } = renderHook(useOrganizationAnnouncementChatLine, {
        wrapper: harness.wrapper,
      });

      rerender();

      expect(
        [...messages.values()].map((message) => message.textContent),
      ).toEqual(expected);
    },
  );
});
