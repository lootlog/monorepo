import type { KilledNpcType } from "@/constants/npc";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import { useLocalStorage } from "usehooks-ts";

const NPC_TYPE_STORAGE_KEY = "stats-top-npcs-type";

export function useStatsNpcType() {
  const [storedNpcType, setNpcType] = useLocalStorage<KilledNpcType>(
    NPC_TYPE_STORAGE_KEY,
    "ELITE2",
  );

  const npcType =
    TRACKABLE_NPC_TYPES.find((type) => type === storedNpcType) ?? "ELITE2";

  return [npcType, setNpcType] as const;
}
