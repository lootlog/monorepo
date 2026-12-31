import { Button } from "@/components/ui/button";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import {
  getGetUserLootlogConfigByAccountIdQueryKey,
  createOrUpdateLootlogCharacterConfig,
  type UserLootlogConfigAccountResponseDto,
} from "@lootlog/client/main";
import { SettingsCharacterPicker } from "@/features/settings/components/shared/settings-character-picker";
import { useCharacterList } from "@/hooks/api/use-character-list";
import { useLootlogCharactersConfig } from "@/hooks/api/use-lootlog-characters-config";

import { CatchingSettingsForm } from "@/features/settings/components/catching/catching-settings-form";
import {
  APPLY_ALL_CHARACTERS_MUTATION_KEY,
  getCatchingSaveKey,
  LOOTLOG_CHARACTERS_CONFIG_MUTATION_KEY,
} from "@/hooks/api/use-update-lootlog-characters-config";
import {
  reportCatchingSave,
  useSettingsSaveStatusStore,
} from "@/lib/settings-persistence/settings-save-status.store";
import { useGameStore } from "@/store/game.store";
import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { useState } from "react";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT();

export const CatchingSettings = () => {
  const queryClient = useQueryClient();
  const accountId = useGameStore((state) => state.game?.hero.accountId ?? "");

  const queryKey = getGetUserLootlogConfigByAccountIdQueryKey({
    accountId,
  });

  const { data: characterList } = useCharacterList();

  const config = useLootlogCharactersConfig();

  const saving = useIsMutating({
    mutationKey: LOOTLOG_CHARACTERS_CONFIG_MUTATION_KEY,
  });

  const initialCharacterId = useGameStore(
    (state) => state.game?.hero.characterId ?? "",
  );

  const [requestedCharacterId, setRequestedCharacterId] =
    useState(initialCharacterId);

  const keyMarks = useSettingsSaveStatusStore((state) => state.keyMarks);

  const characters = characterList ?? [];

  const saveMarkByCharacterId = Object.fromEntries(
    characters.flatMap(({ id }) => {
      const mark = keyMarks[getCatchingSaveKey(String(id))];

      return mark ? [[String(id), mark]] : [];
    }),
  );

  const requestedCharacterExists = characters.some(
    (character) => String(character.id) === requestedCharacterId,
  );

  const selectedCharacterId = requestedCharacterExists
    ? requestedCharacterId
    : String(characters[0]?.id ?? "");

  const applyToAllMutation = useMutation({
    mutationKey: [...APPLY_ALL_CHARACTERS_MUTATION_KEY, accountId],
    mutationFn: async ({
      catchingGuildIds,
      targetCharacterIds,
    }: {
      catchingGuildIds: string[];
      targetCharacterIds: string[];
    }) => {
      const results = await Promise.allSettled(
        targetCharacterIds.map((characterId) =>
          createOrUpdateLootlogCharacterConfig(
            { accountId },
            { characterId, catchingGuildIds },
          ),
        ),
      );

      return {
        saved: results.flatMap((result) =>
          result.status === "fulfilled" ? [result.value] : [],
        ),
        failed: targetCharacterIds.filter(
          (_, index) => results[index]?.status === "rejected",
        ),
      };
    },
    onMutate: async ({ targetCharacterIds }) => {
      reportCatchingSave.saving(targetCharacterIds.map(getCatchingSaveKey));
      const query = queryClient.getQueryCache().find({ queryKey });
      await queryClient.cancelQueries({ queryKey });

      return query;
    },
    onSuccess: async ({ saved, failed }, variables, query) => {
      if (!query || queryClient.getQueryCache().find({ queryKey }) !== query)
        return;
      queryClient.setQueryData<UserLootlogConfigAccountResponseDto>(
        queryKey,
        (current) => ({
          ...current,
          ...Object.fromEntries(saved.map((row) => [row.characterId, row])),
        }),
        { updatedAt: 0 },
      );
      await queryClient.invalidateQueries({ queryKey });

      if (queryClient.getQueryCache().find({ queryKey }) !== query) return;

      if (failed.length === 0) {
        reportCatchingSave.saved();

        return;
      }

      useSettingsSaveStatusStore.getState().markKeys(
        saved.map(({ characterId }) => getCatchingSaveKey(characterId)),
        "saved",
      );
      reportCatchingSave.failed(() =>
        applyToAllMutation.mutate({ ...variables, targetCharacterIds: failed }),
      );

      showRuntimeMessage(
        saved.length === 0
          ? t("settings.catching.applyNoneFailed")
          : t("settings.catching.applyPartialFailed", {
              successCount: saved.length,
              totalCount: variables.targetCharacterIds.length,
            }),
      );
    },
  });

  const handleApplyToAllCharacters = () => {
    const current =
      queryClient.getQueryState<UserLootlogConfigAccountResponseDto>(queryKey);

    if (
      !current?.data ||
      current.status !== "success" ||
      !current.dataUpdatedAt ||
      queryClient.isMutating({
        mutationKey: LOOTLOG_CHARACTERS_CONFIG_MUTATION_KEY,
      })
    )
      return;

    applyToAllMutation.mutate({
      catchingGuildIds:
        current.data[selectedCharacterId]?.catchingGuildIds ?? [],
      targetCharacterIds: characters.map(({ id }) => String(id)),
    });
  };

  return (
    <SettingsTabLayout>
      <SettingsSection
        title={t("settings.catching.characterTitle")}
        description={t("settings.catching.characterDescription")}
      >
        <div className="ll:px-2 ll:py-0.5">
          <SettingsCharacterPicker
            aria-label={t("settings.catching.characterLabel")}
            characters={characters}
            value={selectedCharacterId}
            saveMarkByCharacterId={saveMarkByCharacterId}
            disabled={applyToAllMutation.isPending}
            onValueChange={setRequestedCharacterId}
          />
        </div>
      </SettingsSection>
      {selectedCharacterId ? (
        <CatchingSettingsForm
          key={selectedCharacterId}
          characterId={selectedCharacterId}
          actions={
            characters.length > 1 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleApplyToAllCharacters}
                disabled={
                  !config.isSuccess ||
                  !config.dataUpdatedAt ||
                  config.isFetching ||
                  saving > 0
                }
                loading={applyToAllMutation.isPending}
              >
                {t("settings.catching.applyToAllButton")}
              </Button>
            ) : null
          }
        />
      ) : null}
    </SettingsTabLayout>
  );
};
