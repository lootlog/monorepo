import { useSettingsStore } from "@/store/settings.store";
import { useGameStore } from "@/store/game.store";
import { useShallow } from "zustand/react/shallow";

export const useOnlinePlayersScope = () => {
  const characterId = useGameStore(
    (state) => state.game?.hero.characterId ?? "",
  );

  const defaultWorld = useGameStore((state) => state.game?.world ?? "unknown");

  const { allowWorldSelection, guildIdByCharId, worldByGuildId } =
    useSettingsStore(
      useShallow((state) => ({
        allowWorldSelection: state.allowWorldSelection,
        guildIdByCharId: state.guildIdByCharId,
        worldByGuildId: state.worldByGuildId,
      })),
    );

  const guildId = guildIdByCharId[characterId];
  const world = guildId ? worldByGuildId[guildId] : undefined;

  return {
    allowWorldSelection,
    guildId,
    viewedWorld: world ?? defaultWorld,
  };
};
