import type { UserPreferencesResponseDto } from "@lootlog/client/main";
import { CHAT_APPEARANCE_READABLE_PRESET } from "@lootlog/schema/chat-appearance";

export const createUserPreferences = (
  overrides: Partial<UserPreferencesResponseDto> = {},
): UserPreferencesResponseDto => ({
  userId: "user",
  guildsOrder: [],
  hiddenGuildIds: [],
  theme: "default",
  chatAppearance: { ...CHAT_APPEARANCE_READABLE_PRESET },
  mutes: { players: [], npcs: [] },
  ...overrides,
});
