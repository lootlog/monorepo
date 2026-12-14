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

export type SkillStride = "whole" | "point";

const strideTarget = (
  rank: number,
  { min, max }: { readonly min: number; readonly max: number },
  direction: "raise" | "drop",
  stride: SkillStride,
) => {
  if (stride === "whole") return direction === "raise" ? max : min;

  return direction === "raise"
    ? Math.min(max, rank + 1)
    : Math.max(min, rank - 1);
};

export const skillMoves = (
  { tree, wornOf }: SkillContext,
  set: EquipmentSet,
  direction: "raise" | "drop",
  stride: SkillStride = "whole",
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

    const target = strideTarget(
      rank,
      skillRankRange(tree, skill, set.skills, set.level),
      direction,
      stride,
    );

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
