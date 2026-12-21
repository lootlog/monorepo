import { maxBy } from "es-toolkit";
import {
  type EquipmentSet,
  encodeEquipmentSet,
  rankSkill,
  unequipSlot,
  upgradeSlot,
} from "@lootlog/domain/equipment-set";
import {
  type ItemUpgrade,
  MAX_UPGRADE_LEVEL,
  NO_UPGRADE,
} from "@lootlog/domain/item-upgrade";
import { type FightScore, isClearlyAhead } from "@/lib/fight/fight-run";
import {
  skillPointsAt,
  skillRankRange,
  skillState,
  spentSkillPoints,
  wornSkillWeapons,
} from "@/lib/skills/skill-tree";
import { BUILD_SLOTS, type BuildSlotId } from "./build-pool";
import { type SkillContext, withoutDeadSkills } from "./build-skill-moves";

type ReviewContext = SkillContext & {
  readonly locked: ReadonlySet<BuildSlotId>;
  readonly maxItemChanges: number | null;
  readonly score: (set: EquipmentSet) => Promise<FightScore>;
  readonly onStep: (share: number) => void;
};

type Revert = (set: EquipmentSet) => EquipmentSet;

const preservesSkills = (
  context: ReviewContext,
  slotId: BuildSlotId,
  set: EquipmentSet,
  reverted: EquipmentSet,
) =>
  (slotId !== "weapon" && slotId !== "secondary") ||
  withoutDeadSkills(context, reverted) === reverted ||
  withoutDeadSkills(context, set) !== set;

const slotReverts = (from: EquipmentSet, context: ReviewContext): Revert[] =>
  BUILD_SLOTS.map((slotId) => (set) => {
    const { locked, wornOf } = context;
    const itemId = from.items[slotId];
    const before = from.upgrades[slotId] ?? NO_UPGRADE;
    const after = set.upgrades[slotId] ?? NO_UPGRADE;

    if (itemId === undefined || locked.has(slotId)) return set;

    const upgrade: ItemUpgrade =
      itemId === set.items[slotId]
        ? {
            level: before.level,
            bonus:
              before.level === MAX_UPGRADE_LEVEL
                ? (before.bonus ?? after.bonus)
                : undefined,
            symbol: before.symbol ?? after.symbol,
            reforge: Math.max(before.reforge ?? 0, after.reforge ?? 0),
          }
        : before;

    const reverted = upgradeSlot(
      { ...set, items: { ...set.items, [slotId]: itemId } },
      slotId,
      upgrade,
    );

    if (!preservesSkills(context, slotId, set, reverted)) return set;

    return [...wornOf(reverted).values()].every(
      ({ issues }) => issues.length === 0,
    )
      ? reverted
      : set;
  });

const skillReverts = (
  from: EquipmentSet,
  { tree, wornOf }: ReviewContext,
): Revert[] =>
  tree.map((skill) => (set) => {
    const rank = from.skills[skill.id] ?? 0;
    const range = skillRankRange(tree, skill, set.skills, set.level);

    const { inactive } = skillState(
      skill,
      set.skills,
      set.level,
      wornSkillWeapons(wornOf(set)),
    );

    return !inactive && rank > (set.skills[skill.id] ?? 0) && rank <= range.max
      ? rankSkill(set, skill.id, rank)
      : set;
  });

const swappedSlots = (
  from: EquipmentSet,
  set: EquipmentSet,
  { locked }: ReviewContext,
) =>
  BUILD_SLOTS.filter(
    (slotId) => !locked.has(slotId) && from.items[slotId] !== set.items[slotId],
  );

const withinItemLimit = async (
  from: EquipmentSet,
  found: EquipmentSet,
  limit: number,
  context: ReviewContext,
) => {
  const reverts = slotReverts(from, context);
  let kept = found;
  let dropped = 0;

  for (
    let swapped = swappedSlots(from, kept, context);
    swapped.length > limit;
    swapped = swappedSlots(from, kept, context)
  ) {
    const current = kept;

    const restored = swapped.flatMap((slotId) => {
      const revert = reverts[BUILD_SLOTS.indexOf(slotId)];

      const reverted =
        from.items[slotId] === undefined
          ? unequipSlot(current, slotId)
          : (revert?.(current) ?? current);

      if (
        from.items[slotId] === undefined &&
        !preservesSkills(context, slotId, current, reverted)
      )
        return [];

      return reverted.items[slotId] === from.items[slotId] ? [reverted] : [];
    });

    const scored = await Promise.all(
      restored.map(async (set) => ({ set, score: await context.score(set) })),
    );

    const best = maxBy(scored, ({ score }) => score.score);

    if (!best) {
      return {
        set: from,
        dropped: dropped + swapped.length,
      };
    }

    kept = best.set;
    dropped += 1;
  }

  return { set: kept, dropped };
};

export const reviewBuild = async (
  from: EquipmentSet,
  found: EquipmentSet,
  context: ReviewContext,
) => {
  const leavesPointsUnspent =
    spentSkillPoints(context.tree, from.skills) < skillPointsAt(from.level);

  const reverts: Revert[] = [
    (set) => ({ ...set, mastery: from.mastery, tactics: from.tactics }),
    ...(leavesPointsUnspent
      ? []
      : [
          (set: EquipmentSet) =>
            withoutDeadSkills(context, { ...set, skills: from.skills }),
        ]),
    ...skillReverts(from, context),
    ...slotReverts(from, context),
  ];

  const reviewedScores = new Map<string, Promise<FightScore>>();

  const scoreOf = (set: EquipmentSet, key = encodeEquipmentSet(set)) => {
    const known = reviewedScores.get(key);

    if (known) return known;

    const score = context.score(set);

    reviewedScores.set(key, score);

    return score;
  };

  let kept = found;
  let keptKey = encodeEquipmentSet(kept);
  let keptScore = await scoreOf(kept, keptKey);
  let dropped = 0;

  for (const [index, revert] of reverts.entries()) {
    const reverted = revert(kept);
    const key = encodeEquipmentSet(reverted);

    if (key !== keptKey) {
      const score = await scoreOf(reverted, key);

      if (!isClearlyAhead(keptScore, score)) {
        kept = reverted;
        keptKey = key;
        keptScore = score;
        dropped += 1;
      }
    }

    context.onStep((index + 1) / reverts.length);
  }

  if (context.maxItemChanges === null) return { set: kept, dropped };

  const limited = await withinItemLimit(from, kept, context.maxItemChanges, {
    ...context,
    score: scoreOf,
  });

  return { set: limited.set, dropped: dropped + limited.dropped };
};
