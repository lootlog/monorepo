import { KILLED_NPC_TYPES, type KilledNpcType } from "@/constants/npc";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { Schema } from "effect";

const NPC_TYPE_STORAGE_KEY = "stats-top-npcs-type";

const StoredNpcType = Schema.Literals(KILLED_NPC_TYPES);

export function useStatsNpcType() {
  const [storedNpcType, setNpcType] = useLocalStorage<KilledNpcType>(
    NPC_TYPE_STORAGE_KEY,
    "ELITE2",
    StoredNpcType,
  );

  const npcType =
    TRACKABLE_NPC_TYPES.find((type) => type === storedNpcType) ?? "ELITE2";

  return [npcType, setNpcType] as const;
}
