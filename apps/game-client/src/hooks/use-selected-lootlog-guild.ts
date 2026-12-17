import { useEffect } from "react";
import { useUserPreferences } from "@/hooks/api/use-user-preferences";
import { getVisibleLootlogGuilds } from "@/lib/selected-lootlog-guild";
import { useGlobalStore } from "@/store/global.store";
import { useSettingsStore } from "@/store/settings.store";
import { useGameStore } from "@/store/game.store";
import { useAccessibleGuilds } from "@/hooks/api/use-accessible-guilds";

export function useCurrentCharacterId(): string | null {
  return useGameStore((state) => state.game?.hero.characterId ?? null);
}

export function useSelectedLootlogGuildId(): string | undefined {
  const characterId = useCurrentCharacterId();

  return useSettingsStore((state) =>
    characterId ? state.guildIdByCharId[characterId] : undefined,
  );
}

export function useSelectedLootlogGuildInitialization(): void {
  const gameInitialized = useGlobalStore(
    (state) => state.gameState.gameInitialized,
  );

  const characterId = useCurrentCharacterId();
  const queryEnabled = gameInitialized && Boolean(characterId);

  const { data: guilds, isFetched: areGuildsFetched } =
    useAccessibleGuilds(queryEnabled);

  const { data: userPreferences, isFetched: areUserPreferencesFetched } =
    useUserPreferences(queryEnabled);

  const ensureGuildId = useSettingsStore((state) => state.ensureGuildId);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- corrects the persisted selected guild once the guild and preference queries load, because Margonem tooltips read it outside React
  useEffect(() => {
    if (
      !queryEnabled ||
      !characterId ||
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

    ensureGuildId(characterId, orderedGuildIds);
  }, [
    areGuildsFetched,
    areUserPreferencesFetched,
    characterId,
    ensureGuildId,
    guilds,
    queryEnabled,
    userPreferences?.guildsOrder,
    userPreferences?.hiddenGuildIds,
  ]);
}
