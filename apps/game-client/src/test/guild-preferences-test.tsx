import { createQueryClientWrapper } from "./query-client-wrapper";
import { onTestFinished, vi } from "vitest";
import { configureApiClients } from "@lootlog/client/transport";
import {
  getGetCurrentUserAccessibleGuildsQueryKey,
  getGetUserPreferencesQueryKey,
  getGetUserPreferencesUrl,
  type GuildResponseDto,
  type UserPreferencesResponseDto,
} from "@lootlog/client/main";
import { CHAT_APPEARANCE_READABLE_PRESET } from "@lootlog/schema/chat-appearance";
import { queryClient } from "@/lib/query-client";
import { settingsPatchQueue } from "@/lib/settings-persistence/settings-patch-client";
import {
  accountPreferenceValues,
  createSettingsDocuments,
  readSeededSettingsDocuments,
  seedSettingsDocuments,
} from "./settings-documents-fixtures";

export const createTestGuild = (
  id: string,
  name: string,
): GuildResponseDto => ({
  id,
  name,
  icon: null,
  vanityUrl: null,
  ownerId: "owner",
  publicStatsCardEnabled: false,
  reservationMaxDurationMinutes: 240,
  reservationMinDurationMinutes: 15,
  reservationTimeGranularityMinutes: 15,
  reservationMaxAdvanceDays: 7,
  reservationActiveLimitPerSpot: 1,
  lootDrawExcludedNpcTypes: ["HERO", "EVENT_HERO", "TITAN"],
});

export const createGuildPreferencesTest = () => {
  queryClient.clear();
  settingsPatchQueue.reset();
  queryClient.setDefaultOptions({
    queries: { retry: false, staleTime: Infinity },
    mutations: { retry: false },
  });

  const preferencesKey = getGetUserPreferencesQueryKey();
  const guildsKey = getGetCurrentUserAccessibleGuildsQueryKey();

  const setPreferences = (
    overrides: Partial<UserPreferencesResponseDto> = {},
  ) =>
    queryClient.setQueryData<UserPreferencesResponseDto>(preferencesKey, {
      userId: "user",
      guildsOrder: [],
      hiddenGuildIds: [],
      theme: "default",
      chatAppearance: CHAT_APPEARANCE_READABLE_PRESET,
      mutes: { players: [], npcs: [] },
      ...overrides,
    });

  setPreferences();
  seedSettingsDocuments(queryClient, createSettingsDocuments());
  queryClient.setQueryData(guildsKey, [
    createTestGuild("guild-1", "Alpha"),
    createTestGuild("guild-2", "Beta"),
    createTestGuild("guild-3", "Gamma"),
  ]);

  const request = vi.fn<typeof fetch>().mockImplementation((input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));

    if (url.pathname !== getGetUserPreferencesUrl())
      throw new Error(`Unexpected HTTP request: ${url.pathname}`);

    return Promise.resolve(
      Response.json(queryClient.getQueryData(preferencesKey)),
    );
  });

  const restore = configureApiClients({
    main: { baseUrl: "https://api.example.test", fetch: request },
  });

  const seedAccountPreferences = (
    preferences: Parameters<typeof accountPreferenceValues>[0],
  ) =>
    seedSettingsDocuments(
      queryClient,
      createSettingsDocuments(accountPreferenceValues(preferences)),
    );

  const respondWithSettings = () =>
    Promise.resolve(Response.json(readSeededSettingsDocuments(queryClient)));

  onTestFinished(() => {
    restore();
    settingsPatchQueue.reset();
    queryClient.clear();
  });

  return {
    queryClient,
    preferencesKey,
    guildsKey,
    setPreferences,
    seedAccountPreferences,
    respondWithSettings,
    request,
    wrapper: createQueryClientWrapper(queryClient),
  };
};
