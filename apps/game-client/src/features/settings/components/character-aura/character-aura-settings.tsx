import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { isApiError } from "@lootlog/client/transport";
import {
  characterAurasControllerUpdateOwnAura,
  getCharacterAurasControllerGetAurasQueryKey,
  getCharacterAurasControllerGetOwnAuraQueryKey,
} from "@lootlog/client/main";
import {
  CHARACTER_AURA_IDS,
  isAdminCharacterAuraId,
  isPersonalCharacterAuraId,
  type CharacterAuraId,
} from "@lootlog/schema/character-aura";
import type { SettingsChoiceOption } from "@/features/settings/components/shared/settings-choice-card";
import { SettingsChoiceCards } from "@/features/settings/components/shared/settings-choice-cards";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import {
  type HeroAuraCharacter,
  ownAuraOf,
} from "@/features/character-auras/character-aura-targets";
import { GameVersion } from "@lootlog/schema/game-version";
import { useOwnCharacterAura } from "@/features/character-auras/hooks/use-own-character-aura";
import { reportSettingsSave } from "@/lib/settings-persistence/settings-save-status.store";
import { useGameStore } from "@/store/game.store";

const NO_AURA = "none";

type AuraChoice = CharacterAuraId | typeof NO_AURA;

export const CharacterAuraSettings = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: own } = useOwnCharacterAura({ refetchOnMount: "always" });
  const accountId = useGameStore((state) => state.game?.hero.accountId);
  const characterId = useGameStore((state) => state.game?.hero.characterId);

  const gameVersion =
    useGameStore((state) => state.game?.gameVersion) ?? GameVersion.PL;

  const hero =
    accountId && characterId
      ? { accountId, characterId, gameVersion }
      : undefined;

  const heroAura = ownAuraOf(own, hero);

  const mutation = useMutation({
    mutationFn: ({
      character,
      auraId,
    }: {
      character: HeroAuraCharacter;
      auraId: CharacterAuraId | null;
    }) =>
      characterAurasControllerUpdateOwnAura({
        gameVersion: character.gameVersion,
        gameAccountId: character.accountId,
        characterId: character.characterId,
        auraId,
      }),
    onMutate: () => reportSettingsSave.saving(),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        getCharacterAurasControllerGetOwnAuraQueryKey(),
        updated,
      );
      reportSettingsSave.saved();

      return queryClient.invalidateQueries({
        queryKey: getCharacterAurasControllerGetAurasQueryKey(),
      });
    },
    onError: (_error, variables) =>
      reportSettingsSave.failed(() => mutation.mutate(variables)),
  });

  const mayChoose = (id: CharacterAuraId) => {
    if (isAdminCharacterAuraId(id)) return own?.canGrant ?? false;

    if (isPersonalCharacterAuraId(id))
      return own?.personalAuraIds.includes(id) ?? false;

    return own?.canChange ?? false;
  };

  const options: SettingsChoiceOption<AuraChoice>[] = [
    { value: NO_AURA, title: t("settings.characterAura.none") },
    ...CHARACTER_AURA_IDS.filter(
      (id) =>
        !(isAdminCharacterAuraId(id) || isPersonalCharacterAuraId(id)) ||
        mayChoose(id) ||
        heroAura === id,
    ).map((id) => ({
      value: id,
      title: t(`settings.characterAura.auras.${id}`),
      disabled: !mayChoose(id),
    })),
  ];

  const accountUnverified =
    isApiError(mutation.error) && mutation.error.status === 403;

  const value: AuraChoice | null = own
    ? ((mutation.isPending ? mutation.variables?.auraId : heroAura) ?? NO_AURA)
    : null;

  return (
    <SettingsTabLayout>
      <SettingsSection
        controlId="character-aura"
        title={t("settings.characterAura.title")}
        description={t("settings.characterAura.description")}
      >
        <SettingsChoiceCards
          label={t("settings.characterAura.title")}
          options={options}
          value={value}
          disabled={!own || !hero || mutation.isPending}
          onChange={(choice) => {
            if (!hero) return;

            mutation.mutate({
              character: hero,
              auraId: choice === NO_AURA ? null : choice,
            });
          }}
        />
        {accountUnverified ? (
          <p
            role="status"
            className="ll:m-0 ll:px-2 ll:text-xs ll:leading-4 ll:text-destructive"
          >
            {t("settings.characterAura.accountUnverified")}
          </p>
        ) : null}
      </SettingsSection>
    </SettingsTabLayout>
  );
};
