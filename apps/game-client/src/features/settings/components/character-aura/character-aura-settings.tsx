import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getFixedT } from "@/i18n/translation";
import { updateOwnAura } from "@lootlog/client/main";
import { AURA_CATALOG, queryKeys } from "@/lib/query-keys";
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
import type { HeroAuraCharacter } from "@/features/character-auras/character-aura-targets";
import { useOwnCharacterAura } from "@/features/character-auras/hooks/use-own-character-aura";
import { reportSettingsSave } from "@/lib/settings-persistence/settings-save-status.store";

const t = getFixedT();

const NO_AURA = "none";

type AuraChoice = CharacterAuraId | typeof NO_AURA;

export const CharacterAuraSettings = () => {
  const queryClient = useQueryClient();

  const { own, hero, heroAura } = useOwnCharacterAura({
    refetchOnMount: "always",
  });

  const mutation = useMutation({
    mutationFn: ({
      character,
      auraId,
    }: {
      character: HeroAuraCharacter;
      auraId: CharacterAuraId | null;
    }) =>
      updateOwnAura(
        {
          gameVersion: character.gameVersion,
          gameAccountId: character.accountId,
          characterId: character.characterId,
          auraId,
        },
        AURA_CATALOG,
      ),
    onMutate: () => reportSettingsSave.saving(),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.ownAura(), updated);
      reportSettingsSave.saved();

      return queryClient.invalidateQueries({
        queryKey: queryKeys.auras(),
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
    ...CHARACTER_AURA_IDS.flatMap((id) => {
      const disabled = !mayChoose(id);

      if (disabled && heroAura !== id) return [];

      return [
        { value: id, title: t(`settings.characterAura.auras.${id}`), disabled },
      ];
    }),
  ];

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
      </SettingsSection>
    </SettingsTabLayout>
  );
};
