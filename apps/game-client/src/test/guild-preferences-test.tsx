import { createUserPreferences } from "./user-preferences-fixtures";
import { createTestGuild } from "./guild-fixtures";
import { createQueryClientWrapper } from "./query-client-wrapper";
import { onTestFinished, vi } from "vitest";
import { configureApiClients } from "@lootlog/client/transport";
import {
  getGetCurrentUserAccessibleGuildsQueryKey,
  getGetUserPreferencesQueryKey,
  getGetUserPreferencesUrl,
  type UserPreferencesResponseDto,
} from "@lootlog/client/main";
import { queryClient } from "@/lib/query-client";
import { settingsPatchQueue } from "@/lib/settings-persistence/settings-patch-client";
import {
  accountPreferenceValues,
  createSettingsDocuments,
  readSeededSettingsDocuments,
  seedSettingsDocuments,
} from "./settings-documents-fixtures";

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
    queryClient.setQueryData(preferencesKey, createUserPreferences(overrides));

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
