import { useSelectedLootlogGuildId } from "@/hooks/use-selected-lootlog-guild";
import { useGameStore } from "@/store/game.store";
import { useSettingsStore } from "@/store/settings.store";
import { useTimersStore } from "@/store/timers.store";

export const useTimersWorld = () => {
  const guildId = useSelectedLootlogGuildId();
  const gameWorld = useGameStore((state) => state.game?.world ?? "unknown");
  const grouped = useTimersStore((state) => state.generalConfig.timersGrouping);

  const allowWorldSelection = useSettingsStore(
    (state) => !grouped && !!state.allowWorldSelection,
  );

  const selectedWorld = useSettingsStore((state) =>
    allowWorldSelection && guildId ? state.worldByGuildId[guildId] : undefined,
  );

  return { allowWorldSelection, guildId, world: selectedWorld || gameWorld };
};
