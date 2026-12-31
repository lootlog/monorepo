import type { UserCurrentGuildResponseDto } from "@lootlog/client/main";

export const createTestGuild = (
  id = "guild-1",
  name = "Alpha",
  overrides: Partial<UserCurrentGuildResponseDto> = {},
): UserCurrentGuildResponseDto => ({
  id,
  name,
  icon: null,
  vanityUrl: null,
  ownerId: "owner",
  publicStatsCardEnabled: false,
  hasLootlogAccess: true,
  isAccessDataStale: false,
  ...overrides,
});
