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

const slotReverts = (
  from: EquipmentSet,
  { locked, wornOf }: ReviewContext,
): Revert[] =>
  BUILD_SLOTS.map((slotId) => (set) => {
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

      return reverted.items[slotId] === from.items[slotId] ? [reverted] : [];
    });

    const scored = await Promise.all(
      restored.map(async (set) => ({ set, score: await context.score(set) })),
    );

    const best = maxBy(scored, ({ score }) => score.score);

    if (!best) {
      return {
        set: { ...kept, items: from.items, upgrades: from.upgrades },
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

  let kept = found;
  let keptScore = await context.score(kept);
  let dropped = 0;

  for (const [index, revert] of reverts.entries()) {
    const reverted = revert(kept);

    if (encodeEquipmentSet(reverted) !== encodeEquipmentSet(kept)) {
      const score = await context.score(reverted);

      if (!isClearlyAhead(keptScore, score)) {
        kept = reverted;
        keptScore = score;
        dropped += 1;
      }
    }

    context.onStep((index + 1) / reverts.length);
  }

  if (context.maxItemChanges === null) return { set: kept, dropped };

  const limited = await withinItemLimit(
    from,
    kept,
    context.maxItemChanges,
    context,
  );

  return { set: limited.set, dropped: dropped + limited.dropped };
};
