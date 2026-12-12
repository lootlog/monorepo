import { type EquipmentSet, rankSkill } from "@lootlog/domain/equipment-set";
import type { wornItemsOf } from "@/hooks/use-worn-items";
import {
  type SkillDefinition,
  skillRankRange,
  skillState,
  wornSkillWeapons,
} from "@/lib/skills/skill-tree";

export type SkillContext = {
  readonly tree: readonly SkillDefinition[];
  readonly wornOf: (set: EquipmentSet) => ReturnType<typeof wornItemsOf>;
};

export type SkillMove = {
  readonly skillId: number;
  readonly set: EquipmentSet;
};

export const skillMoves = (
  { tree, wornOf }: SkillContext,
  set: EquipmentSet,
  direction: "raise" | "drop",
): SkillMove[] => {
  const weapons = wornSkillWeapons(wornOf(set));

  return tree.flatMap((skill) => {
    const { rank, inactive } = skillState(
      skill,
      set.skills,
      set.level,
      weapons,
    );

    if (direction === "raise" && inactive) return [];

    const range = skillRankRange(tree, skill, set.skills, set.level);
    const target = direction === "raise" ? range.max : range.min;

    return target === rank
      ? []
      : [{ skillId: skill.id, set: rankSkill(set, skill.id, target) }];
  });
};

export const withoutDeadSkills = (
  context: SkillContext,
  start: EquipmentSet,
) => {
  let set = start;
  let dropped = true;

  while (dropped) {
    const weapons = wornSkillWeapons(context.wornOf(set));

    const dead = skillMoves(context, set, "drop").find(({ skillId }) =>
      context.tree.some(
        (skill) =>
          skill.id === skillId &&
          skillState(skill, set.skills, set.level, weapons).inactive,
      ),
    );

    dropped = dead !== undefined;
    set = dead?.set ?? set;
  }

  return set;
};
