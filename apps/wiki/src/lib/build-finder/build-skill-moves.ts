import { maxBy, orderBy } from "es-toolkit";
import { type EquipmentSet, rankSkill } from "@lootlog/domain/equipment-set";
import type { wornItemsOf } from "@/hooks/use-worn-items";
import {
  type SkillDefinition,
  type SkillWeapon,
  isLearnable,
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

const deadPointTransfer = (
  { tree }: SkillContext,
  set: EquipmentSet,
  weapons: ReadonlySet<SkillWeapon>,
) => {
  const ranked = tree.map((skill) => ({
    skill,
    ...skillState(skill, set.skills, set.level, weapons),
  }));

  const dead = ranked.find(({ rank, inactive }) => inactive && rank > 0);

  if (!dead) return null;

  const heirs = orderBy(
    ranked.filter(
      ({ skill, rank, inactive }) => !inactive && rank < skill.maxRank,
    ),
    [
      ({ skill }) => skill.level <= dead.skill.level,
      ({ rank }) => rank > 0,
      ({ skill }) => skill.level,
    ],
    ["desc", "desc", "desc"],
  );

  for (const heir of heirs) {
    const limit = Math.min(dead.rank, heir.skill.maxRank - heir.rank);

    for (let moved = limit; moved > 0; moved--) {
      const next = rankSkill(
        rankSkill(set, dead.skill.id, dead.rank - moved),
        heir.skill.id,
        heir.rank + moved,
      );

      if (isLearnable(tree, next.skills)) return next;
    }
  }

  const last = maxBy(
    ranked.filter(({ rank }) => rank > 0),
    ({ skill }) => skill.level,
  );

  return last ? rankSkill(set, last.skill.id, 0) : null;
};

export const withoutDeadSkills = (
  context: SkillContext,
  start: EquipmentSet,
) => {
  const weapons = wornSkillWeapons(context.wornOf(start));

  const isDead = (set: EquipmentSet, skillId: number) =>
    context.tree.some(
      (skill) =>
        skill.id === skillId &&
        skillState(skill, set.skills, set.level, weapons).inactive,
    );

  let set = start;

  for (
    let next: EquipmentSet | null = start;
    next !== null;
    next =
      skillMoves(context, set, "drop").find(({ skillId }) =>
        isDead(set, skillId),
      )?.set ?? deadPointTransfer(context, set, weapons)
  ) {
    set = next;
  }

  return set;
};
