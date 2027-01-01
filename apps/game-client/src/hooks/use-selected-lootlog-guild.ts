import { useEffect } from "react";
import { useUserPreferences } from "@/hooks/api/use-user-preferences";
import { useShallow } from "zustand/react/shallow";
import {
  getVisibleLootlogGuilds,
  getSelectedLootlogGuildId,
} from "@/lib/selected-lootlog-guild";
import { useGlobalStore } from "@/store/global.store";
import { useSettingsStore } from "@/store/settings.store";
import { useGameStore } from "@/store/game.store";
import { useAccessibleGuilds } from "@/hooks/api/use-accessible-guilds";

export function useCurrentCharacter() {
  return useGameStore(
    useShallow(({ game }) => {
      const hero = game?.hero;

      return hero?.accountId && hero.characterId
        ? { accountId: hero.accountId, characterId: hero.characterId }
        : undefined;
    }),
  );
}

export function useSelectedLootlogGuildId(): string | undefined {
  const character = useCurrentCharacter();

  return useSettingsStore((state) =>
    getSelectedLootlogGuildId(state.guildIdByCharId, character),
  );
}

export function useSelectedLootlogWorld(allowOverride = true) {
  const guildId = useSelectedLootlogGuildId();
  const currentWorld = useGameStore((state) => state.game?.world ?? "unknown");

  const allowWorldSelection = useSettingsStore(
    (state) => allowOverride && !!state.allowWorldSelection,
  );

  const selectedWorld = useSettingsStore((state) =>
    guildId && allowWorldSelection ? state.worldByGuildId[guildId] : undefined,
  );

  return { allowWorldSelection, guildId, world: selectedWorld || currentWorld };
}

export function useSelectedLootlogGuildInitialization(): void {
  const gameInitialized = useGlobalStore(
    (state) => state.gameState.gameInitialized,
  );

  const character = useCurrentCharacter();
  const queryEnabled = gameInitialized && Boolean(character);

  const { data: guilds, isFetched: areGuildsFetched } =
    useAccessibleGuilds(queryEnabled);

  const { data: userPreferences, isFetched: areUserPreferencesFetched } =
    useUserPreferences(queryEnabled);

  const ensureGuildId = useSettingsStore((state) => state.ensureGuildId);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- corrects the persisted selected guild once the guild and preference queries load, because Margonem tooltips read it outside React
  useEffect(() => {
    if (
      !queryEnabled ||
      !character ||
      !areGuildsFetched ||
      !areUserPreferencesFetched ||
      !guilds?.length
    ) {
      return;
    }

    const orderedGuildIds = getVisibleLootlogGuilds(
      guilds,
      userPreferences?.guildsOrder,
      userPreferences?.hiddenGuildIds,
    ).map((guild) => guild.id);

    ensureGuildId(character, orderedGuildIds);
  }, [
    areGuildsFetched,
    areUserPreferencesFetched,
    character,
    ensureGuildId,
    guilds,
    queryEnabled,
    userPreferences?.guildsOrder,
    userPreferences?.hiddenGuildIds,
  ]);
}
