import type {
  TacticCondition,
  TacticFlagKind,
} from "@lootlog/domain/battle-tactics";
import {
  availabilityOf,
  ENEMY_TEAM_DEBUFFS,
  isComboFinisher,
  SELF_BUFFS,
  TARGET_DEBUFFS,
  TEAM_BUFF_CASTER_SHARE,
  type ActiveSkill,
  type Reach,
  type TacticRuleStep,
  type TacticStep,
} from "./fight-skills";
import { inMeleeContact, type FighterState } from "./fight-state";

export type TacticView = {
  readonly actor: FighterState;
  readonly enemy: FighterState | null;
  readonly reach: Reach;
};

const hpPercent = (state: FighterState) =>
  (100 * state.hp) / state.combatant.hp;

const skillKeys = (step: TacticStep) =>
  step === "attack" || step === "step"
    ? new Set<string>()
    : new Set(step.effects.keys());

const hasBuffFrom = (
  holder: FighterState | null,
  source: FighterState,
  keys: ReadonlySet<string>,
) =>
  holder !== null &&
  holder.buffs.some(
    (buff) => buff.source === source.index && keys.has(buff.key),
  );

const FROST_BOOST = "slowfreeze_per";

const isSlowed = (enemy: FighterState) =>
  (enemy.frostSlow?.boostTurnsLeft ?? 0) > 0;

const hasFrostBoostFrom = (
  enemy: FighterState | null,
  source: FighterState,
  keys: ReadonlySet<string>,
) =>
  keys.has(FROST_BOOST) &&
  enemy !== null &&
  enemy.frostSlow?.source === source.index &&
  isSlowed(enemy);

const hasDamageOverTime = (state: FighterState) =>
  state.poison !== null ||
  state.wound !== null ||
  state.injure !== null ||
  state.critWound !== null ||
  state.anguish !== null ||
  state.skillDots.size > 0;

const flagHolds = (
  kind: TacticFlagKind,
  step: TacticStep,
  { actor, enemy }: TacticView,
) => {
  switch (kind) {
    case "skillBuff":
      return hasBuffFrom(actor, actor, skillKeys(step));
    case "skillDebuff": {
      const keys = skillKeys(step);

      return (
        hasBuffFrom(enemy, actor, keys) || hasFrostBoostFrom(enemy, actor, keys)
      );
    }

    case "enemyPoisoned":
      return enemy !== null && enemy.poison !== null;
    case "ownDamageOverTime":
      return hasDamageOverTime(actor);
    case "enemyInMelee":
      return enemy !== null && inMeleeContact(actor, enemy);
    case "enemyAbsorb":
      return enemy !== null && enemy.absorbLeft + enemy.absorbMagicLeft > 0;
  }
};

const holds = (
  condition: TacticCondition,
  step: TacticStep,
  view: TacticView,
): boolean => {
  const { actor, enemy } = view;

  switch (condition.kind) {
    case "ownHp":
    case "enemyHp": {
      const subject = condition.kind === "ownHp" ? actor : enemy;

      if (subject === null) return false;

      return condition.below
        ? hpPercent(subject) < condition.percent
        : hpPercent(subject) >= condition.percent;
    }

    case "combo":
      return actor.comboPoints >= condition.atLeast;
    case "mana":
      return actor.mana >= condition.atLeast;
    case "energy":
      return actor.energy >= condition.atLeast;
    case "ownTurn":
      return actor.moves + 1 <= condition.atMost;
    case "enemyProfession":
      return enemy?.combatant.profession === condition.profession;
    default:
      return flagHolds(condition.kind, step, view) === condition.active;
  }
};

export const matchingRule = (view: TacticView): TacticRuleStep | null =>
  view.actor.combatant.tactics.rules.find(
    ({ step, groups }) =>
      availabilityOf(view.actor, step, view.reach) === "take" &&
      (groups.length === 0 ||
        groups.some((group) =>
          group.every((condition) => holds(condition, step, view)),
        )),
  ) ?? null;

const LOW_HEALTH_PERCENT = 50;

const LOW_RESOURCE_SHARE = 0.3;

const HEAL_KEYS: ReadonlySet<string> = new Set([
  "heal_per",
  "healall_per",
  "combo_heal_per",
  "bandage_per",
]);

const CLEANSE_KEYS: ReadonlySet<string> = new Set(["removedot-allies"]);

const RESTORE_KEYS = {
  energy: new Set(["energyrestore_per", "combo_energyrestore_per"]),
  mana: new Set(["manarestore_per"]),
} satisfies Record<ActiveSkill["resource"], ReadonlySet<string>>;

const BUFF_KEYS: ReadonlySet<string> = new Set([
  ...SELF_BUFFS,
  ...TEAM_BUFF_CASTER_SHARE.keys(),
]);

const DEBUFF_KEYS: ReadonlySet<string> = new Set([
  ...TARGET_DEBUFFS,
  ...ENEMY_TEAM_DEBUFFS,
]);

const keysOf = (skill: ActiveSkill, keys: ReadonlySet<string>) =>
  new Set([...skill.effects.keys()].filter((key) => keys.has(key)));

const hasAny = (skill: ActiveSkill, keys: ReadonlySet<string>) =>
  keysOf(skill, keys).size > 0;

const lastingKeysOf = (skill: ActiveSkill, keys: ReadonlySet<string>) =>
  new Set(
    [...keysOf(skill, keys)].filter(
      (key) => (skill.effects.get(key)?.turns ?? 1) > 1,
    ),
  );

export const fullComboOf = (skill: ActiveSkill) =>
  skill.effects.get("combo-max")?.value ?? null;

const hasFullCombo = (actor: FighterState, skill: ActiveSkill) =>
  actor.comboPoints >= (fullComboOf(skill) ?? Infinity);

const buildsCombo = (skill: ActiveSkill) => skill.effects.has("combo-skill");

const isRunningLow = (actor: FighterState, resource: ActiveSkill["resource"]) =>
  resource === "energy"
    ? actor.energy < LOW_RESOURCE_SHARE * actor.combatant.energy
    : actor.mana < LOW_RESOURCE_SHARE * actor.combatant.mana;

const urgencyOf = (
  skill: ActiveSkill,
  { actor, enemy }: TacticView,
): number | null => {
  if (isComboFinisher(skill) && actor.comboPoints === 0) return null;

  if (hpPercent(actor) < LOW_HEALTH_PERCENT && hasAny(skill, HEAL_KEYS))
    return 0;

  if (isComboFinisher(skill) && !hasFullCombo(actor, skill)) return null;

  if (hasDamageOverTime(actor) && hasAny(skill, CLEANSE_KEYS)) return 1;

  if (
    (["energy", "mana"] as const).some(
      (resource) =>
        isRunningLow(actor, resource) && hasAny(skill, RESTORE_KEYS[resource]),
    )
  ) {
    return 2;
  }

  const buffs = lastingKeysOf(skill, BUFF_KEYS);

  if (buffs.size > 0 && !hasBuffFrom(actor, actor, buffs)) return 3;

  const debuffs = lastingKeysOf(skill, DEBUFF_KEYS);

  if (enemy !== null && debuffs.size > 0 && !hasBuffFrom(enemy, actor, debuffs))
    return 4;

  if (
    enemy !== null &&
    lastingKeysOf(skill, new Set([FROST_BOOST])).size > 0 &&
    !isSlowed(enemy)
  ) {
    return 4;
  }

  return isComboFinisher(skill) ? 5 : null;
};

export type TacticRole = "heal" | "finisher" | "buff" | "debuff" | "strike";

export const hasTacticRole = (skill: ActiveSkill, role: TacticRole) => {
  switch (role) {
    case "heal":
      return hasAny(skill, HEAL_KEYS);
    case "finisher":
      return isComboFinisher(skill);
    case "buff":
      return lastingKeysOf(skill, BUFF_KEYS).size > 0;
    case "debuff":
      return (
        lastingKeysOf(skill, DEBUFF_KEYS).size > 0 ||
        lastingKeysOf(skill, new Set([FROST_BOOST])).size > 0
      );
    case "strike":
      return skill.attacks && !isComboFinisher(skill);
  }
};

const takeable = ({ actor, reach }: TacticView): TacticStep[] => {
  const skills = actor.combatant.tactics.actives.filter(
    (skill: ActiveSkill) => availabilityOf(actor, skill, reach) === "take",
  );

  if (availabilityOf(actor, "attack", reach) === "take") {
    return ["attack", ...skills];
  }

  return availabilityOf(actor, "step", reach) === "take"
    ? ["step", ...skills]
    : skills;
};

export const situationalStep = (
  view: TacticView,
  hardestHit: (steps: readonly TacticStep[]) => TacticStep | null,
): TacticStep | null => {
  const candidates = takeable(view);

  const urgent = candidates.reduce<{
    skill: ActiveSkill | null;
    urgency: number;
  }>(
    (best, step) => {
      if (step === "attack" || step === "step") return best;

      const urgency = urgencyOf(step, view);

      return urgency !== null && urgency < best.urgency
        ? { skill: step, urgency }
        : best;
    },
    { skill: null, urgency: Infinity },
  ).skill;

  if (urgent) return urgent;

  const strikes = candidates.filter(
    (step) =>
      step === "attack" ||
      step === "step" ||
      (step.attacks && !isComboFinisher(step)),
  );

  const builders = strikes.filter(
    (step) => step !== "attack" && step !== "step" && buildsCombo(step),
  );

  const savesForFinisher =
    builders.length > 0 &&
    view.actor.combatant.tactics.actives.some(isComboFinisher);

  return hardestHit(savesForFinisher ? builders : strikes);
};
