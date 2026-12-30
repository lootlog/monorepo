import {
  reportSettingsSave,
  useSettingsSaveStatusStore,
} from "@/lib/settings-persistence/settings-save-status.store";
import { createOptimisticSettingsUpdate } from "@lootlog/client/optimistic-settings";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useGameStore } from "@/store/game.store";
import {
  getGetUserLootlogConfigByAccountIdQueryKey,
  getGetUserPreferencesQueryKey,
  createOrUpdateLootlogCharacterConfig,
  type CreateOrUpdateLootlogCharacterConfigDto,
  type UserLootlogConfigAccountResponseDto,
  type UserPreferencesResponseDto,
} from "@lootlog/client/main";

export const LOOTLOG_CHARACTERS_CONFIG_MUTATION_KEY = [
  "createOrUpdateLootlogCharacterConfig",
];

export const APPLY_ALL_CHARACTERS_MUTATION_KEY = [
  ...LOOTLOG_CHARACTERS_CONFIG_MUTATION_KEY,
  "all",
];

export const getCatchingSaveKey = (characterId: string) =>
  `lootlogCharacter:${characterId}`;

export type LootlogCharacterConfigUpdater = (
  current: UserLootlogConfigAccountResponseDto | undefined,
) => CreateOrUpdateLootlogCharacterConfigDto;

const applyCharacterConfig = createOptimisticSettingsUpdate<
  UserLootlogConfigAccountResponseDto,
  CreateOrUpdateLootlogCharacterConfigDto & {
    accountId: string;
    userId: string | undefined;
  }
>(
  ({ accountId }) => getGetUserLootlogConfigByAccountIdQueryKey({ accountId }),
  (current, { characterId, accountId, userId, catchingGuildIds }) => ({
    ...current,
    [characterId]: {
      userId: current[characterId]?.userId ?? userId ?? "",
      accountId,
      characterId,
      catchingGuildIds,
    },
  }),
  { key: ({ characterId }) => characterId, partialResponse: true },
);

export const useUpdateLootlogCharactersConfig = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationKey: LOOTLOG_CHARACTERS_CONFIG_MUTATION_KEY,
    scope: { id: "lootlog-characters-config" },
    mutationFn: (options: CreateOrUpdateLootlogCharacterConfigDto) => {
      const accountId = useGameStore.getState().game?.hero.accountId;

      if (!accountId) {
        throw new Error("Canonical game identity is unavailable");
      }

      return createOrUpdateLootlogCharacterConfig({ accountId }, options);
    },
    onMutate: (variables) => {
      const accountId = useGameStore.getState().game?.hero.accountId;

      if (!accountId) return;

      reportSettingsSave.saving([getCatchingSaveKey(variables.characterId)]);

      return applyCharacterConfig(queryClient, {
        ...variables,
        accountId,
        userId: queryClient.getQueryData<UserPreferencesResponseDto>(
          getGetUserPreferencesQueryKey(),
        )?.userId,
      });
    },
    onSettled: (saved, _error, _variables, finish) => {
      const result = finish?.(
        saved ? { [saved.characterId]: saved } : undefined,
      );

      if (!result) return;

      if (result.failed.length === 0) {
        reportSettingsSave.saved();

        return;
      }

      useSettingsSaveStatusStore
        .getState()
        .markKeys(result.savedKeys.map(getCatchingSaveKey), "saved");
      reportSettingsSave.failed(() => {
        for (const { characterId, catchingGuildIds } of result.failed) {
          mutation.mutate({ characterId, catchingGuildIds });
        }
      });
    },
  });

  const mutateFromCurrent = (updater: LootlogCharacterConfigUpdater) => {
    const accountId = useGameStore.getState().game?.hero.accountId;

    const current = accountId
      ? queryClient.getQueryData<UserLootlogConfigAccountResponseDto>(
          getGetUserLootlogConfigByAccountIdQueryKey({ accountId }),
        )
      : undefined;

    mutation.mutate(updater(current));
  };

  return { ...mutation, mutateFromCurrent };
};
