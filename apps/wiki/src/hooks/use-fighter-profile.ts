import { useSkillTree } from "@/hooks/use-skill-tree";
import { useSetWornItems } from "@/hooks/use-worn-items";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { setFighterProfile } from "@/lib/fight/fighter-profile";

export const useFighterProfile = (set: EquipmentSet) => {
  const { wornItems, isLoaded, isError } = useSetWornItems(set);
  const { data: tree, isPending } = useSkillTree(set.profession);

  return {
    profile: setFighterProfile(set, wornItems, tree ?? []),
    wornItems,
    isLoaded: isLoaded && !isPending,
    isError,
  };
};

export type FightBlocker = "missingProfession" | "itemsLoading" | "itemsFailed";

export type FighterReadiness = ReturnType<typeof useFighterProfile>;

export const fightBlocker = (
  mine: FighterReadiness,
  opponent: FighterReadiness,
): FightBlocker | null => {
  if (!mine.profile || !opponent.profile) return "missingProfession";

  if (mine.isLoaded && opponent.isLoaded) return null;

  return mine.isError || opponent.isError ? "itemsFailed" : "itemsLoading";
};
