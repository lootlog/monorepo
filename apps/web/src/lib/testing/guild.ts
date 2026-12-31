import type {
  GuildResponseDto,
  UserCurrentGuildResponseDto,
} from "@lootlog/client/main";

export const createGuild = (
  overrides: Partial<GuildResponseDto> = {},
): GuildResponseDto => ({
  id: "guild-1",
  name: "Guild",
  ownerId: "owner",
  publicStatsCardEnabled: false,
  reservationMaxDurationMinutes: 120,
  reservationMinDurationMinutes: 5,
  reservationTimeGranularityMinutes: 5,
  reservationMaxAdvanceDays: 7,
  reservationActiveLimitPerSpot: 1,
  lootDrawExcludedNpcTypes: ["HERO", "EVENT_HERO", "TITAN"],
  ...overrides,
});

export const createCurrentGuild = (
  overrides: Partial<UserCurrentGuildResponseDto> = {},
): UserCurrentGuildResponseDto => ({
  id: "guild-1",
  name: "Guild",
  icon: null,
  vanityUrl: null,
  ownerId: "owner",
  publicStatsCardEnabled: false,
  hasLootlogAccess: true,
  isAccessDataStale: false,
  ...overrides,
});
