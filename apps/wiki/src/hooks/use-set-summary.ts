import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useSkillTree } from "@/hooks/use-skill-tree";
import { useLoadedWornItems } from "@/hooks/use-worn-items";
import { sumSkillBonuses } from "@/lib/skills/skill-stats";
import { wornSkillWeapons } from "@/lib/skills/skill-tree";

export const useSetSummary = () => {
  const { set } = useEquipmentSet();
  const { wornItems, isLoaded } = useLoadedWornItems();
  const { data: tree, isPending } = useSkillTree(set.profession);
  const weapons = wornSkillWeapons(wornItems);

  return {
    wornItems,
    skillBonuses: sumSkillBonuses(tree ?? [], set.skills, set.level, weapons),
    weapons,
    isLoaded: isLoaded && (set.profession === null || !isPending),
  };
};
