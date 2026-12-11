import { useSkillTree } from "@/hooks/use-skill-tree";
import { useSetWornItems } from "@/hooks/use-worn-items";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { fighterProfile } from "@/lib/fight/fighter-profile";
import { SKILL_LEVEL_CAP, wornSkillWeapons } from "@/lib/skills/skill-tree";

export const useFighterProfile = (set: EquipmentSet) => {
  const { wornItems, isLoaded, isError } = useSetWornItems(set);
  const { data: tree, isPending } = useSkillTree(set.profession);

  if (set.profession === null) {
    return { profile: null, wornItems, isLoaded, isError };
  }

  return {
    profile: fighterProfile({
      profession: set.profession,
      level: set.level ?? SKILL_LEVEL_CAP,
      items: [...wornItems.values()],
      tree: tree ?? [],
      ranks: set.skills,
      weapons: wornSkillWeapons(wornItems),
      mastery: set.mastery,
      tactics: set.tactics,
    }),
    wornItems,
    isLoaded: isLoaded && !isPending,
    isError,
  };
};
