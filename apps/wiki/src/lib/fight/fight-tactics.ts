import type {
  BattleAi,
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
  type AiPolicy,
  type Reach,
  type Tactics,
  type TacticRuleStep,
  type TacticStep,
} from "./fight-skills";
import { restoredBy } from "./fight-cast";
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

export const DEFAULT_AI_POLICY: AiPolicy = {
  idle: new Set(),
  weights: new Map(),
  finishAt: new Map(),
  healBelow: 50,
  restoreBelow: 30,
};

export const startingPolicyOf = ({
  policy,
  startingPolicy,
}: Pick<Tactics, "policy" | "startingPolicy">) =>
  policy ?? startingPolicy ?? DEFAULT_AI_POLICY;

const policyOf = (actor: FighterState) =>
  startingPolicyOf(actor.combatant.tactics);

export const strikeWeight = (actor: FighterState, step: TacticStep) =>
  step === "attack" || step === "step"
    ? 1
    : (policyOf(actor).weights.get(step.id) ?? 1);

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

const FROST_BOOST_KEYS: ReadonlySet<string> = new Set([FROST_BOOST]);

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

const keepsUp = (skill: ActiveSkill, keys: ReadonlySet<string>) =>
  lastingKeysOf(skill, keys).size > 0;

export const healsItself = (skill: ActiveSkill) => hasAny(skill, HEAL_KEYS);

export const restoresItself = (skill: ActiveSkill) =>
  hasAny(skill, RESTORE_KEYS.energy) || hasAny(skill, RESTORE_KEYS.mana);

export const isSituationalCast = (skill: ActiveSkill) =>
  hasAny(skill, HEAL_KEYS) ||
  hasAny(skill, CLEANSE_KEYS) ||
  hasAny(skill, RESTORE_KEYS.energy) ||
  hasAny(skill, RESTORE_KEYS.mana) ||
  keepsUp(skill, BUFF_KEYS) ||
  keepsUp(skill, DEBUFF_KEYS) ||
  keepsUp(skill, FROST_BOOST_KEYS);

export const isStrikeSkill = (skill: ActiveSkill) =>
  !isComboFinisher(skill) && (skill.attacks || !isSituationalCast(skill));

export const fullComboOf = (skill: ActiveSkill) =>
  skill.effects.get("combo-max")?.value ?? null;

export const aiPolicyOf = (
  { healBelow, restoreBelow, finishAt, idle }: BattleAi,
  actives: readonly ActiveSkill[],
): AiPolicy => ({
  idle: new Set(idle),
  weights: new Map(),
  finishAt: new Map(
    actives.flatMap((skill): [number, number][] =>
      finishAt !== null &&
      isComboFinisher(skill) &&
      finishAt < (fullComboOf(skill) ?? 0)
        ? [[skill.id, finishAt]]
        : [],
    ),
  ),
  healBelow,
  restoreBelow,
});

const hasComboToFinish = (
  actor: FighterState,
  skill: ActiveSkill,
  settings: AiPolicy,
) =>
  actor.comboPoints >=
  (settings.finishAt.get(skill.id) ?? fullComboOf(skill) ?? Infinity);

const buildsCombo = (skill: ActiveSkill) => skill.effects.has("combo-skill");

const isRunningLow = (
  actor: FighterState,
  resource: ActiveSkill["resource"],
  belowPercent: number,
) =>
  resource === "energy"
    ? 100 * actor.energy < belowPercent * actor.combatant.energy
    : 100 * actor.mana < belowPercent * actor.combatant.mana;

const unlocksSkill = (actor: FighterState, restoring: ActiveSkill) => {
  const restored = restoredBy(
    actor,
    restoring,
    isComboFinisher(restoring)
      ? Math.min(
          actor.comboPoints,
          restoring.effects.get("combo-max")?.value ?? 0,
        )
      : 0,
  );

  return actor.combatant.tactics.actives.some((skill: ActiveSkill) => {
    const held = skill.resource === "energy" ? actor.energy : actor.mana;

    return (
      skill !== restoring &&
      skill.cost > held &&
      skill.cost <= held + restored[skill.resource]
    );
  });
};

const occasionOf = (
  skill: ActiveSkill,
  { actor, enemy }: TacticView,
  settings: AiPolicy,
): number | null => {
  if (hpPercent(actor) < settings.healBelow && hasAny(skill, HEAL_KEYS))
    return 0;

  if (hasDamageOverTime(actor) && hasAny(skill, CLEANSE_KEYS)) return 1;

  if (
    (["energy", "mana"] as const).some(
      (resource) =>
        isRunningLow(actor, resource, settings.restoreBelow) &&
        hasAny(skill, RESTORE_KEYS[resource]),
    ) &&
    unlocksSkill(actor, skill)
  ) {
    return 2;
  }

  if (
    keepsUp(skill, BUFF_KEYS) &&
    !hasBuffFrom(actor, actor, lastingKeysOf(skill, BUFF_KEYS))
  )
    return 3;

  if (
    enemy !== null &&
    keepsUp(skill, DEBUFF_KEYS) &&
    !hasBuffFrom(enemy, actor, lastingKeysOf(skill, DEBUFF_KEYS))
  )
    return 4;

  return enemy !== null && keepsUp(skill, FROST_BOOST_KEYS) && !isSlowed(enemy)
    ? 4
    : null;
};

const urgencyOf = (skill: ActiveSkill, view: TacticView): number | null => {
  const { actor } = view;
  const settings = policyOf(actor);
  const finisher = isComboFinisher(skill);

  if (finisher && actor.comboPoints === 0) return null;

  const occasion = settings.idle.has(skill.id)
    ? null
    : occasionOf(skill, view, settings);

  if (occasion === 0) return 0;

  if (finisher && !hasComboToFinish(actor, skill, settings)) return null;

  return occasion ?? (finisher ? 5 : null);
};

export type TacticRole = "heal" | "finisher" | "buff" | "debuff" | "strike";

export const hasTacticRole = (skill: ActiveSkill, role: TacticRole) => {
  switch (role) {
    case "heal":
      return hasAny(skill, HEAL_KEYS);
    case "finisher":
      return isComboFinisher(skill);
    case "buff":
      return keepsUp(skill, BUFF_KEYS);
    case "debuff":
      return keepsUp(skill, DEBUFF_KEYS) || keepsUp(skill, FROST_BOOST_KEYS);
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
    (step) => step === "attack" || step === "step" || isStrikeSkill(step),
  );

  const builders = strikes.filter(
    (step) => step !== "attack" && step !== "step" && buildsCombo(step),
  );

  const savesForFinisher =
    builders.length > 0 &&
    view.actor.combatant.tactics.actives.some(isComboFinisher);

  return hardestHit(savesForFinisher ? builders : strikes);
};
