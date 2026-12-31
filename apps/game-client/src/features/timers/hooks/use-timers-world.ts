import { useSelectedLootlogWorld } from "@/hooks/use-selected-lootlog-guild";
import { useTimersStore } from "@/store/timers.store";

export const useTimersWorld = () => {
  const grouped = useTimersStore((state) => state.generalConfig.timersGrouping);

  return useSelectedLootlogWorld(!grouped);
};
