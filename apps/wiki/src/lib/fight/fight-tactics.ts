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
import { currentArmor } from "./fight-defence";
import { closingDuel } from "./fight-opponent-model";
import { plannedCandidates, canPress, rescueAction } from "./fight-reactions";
import { bandageFits, restoredBy } from "./fight-cast";
import {
  combatDistance,
  hasDamageOverTime,
  healthShare,
  isImmune,
  inMeleeContact,
  type FighterState,
} from "./fight-state";

export type TacticView = {
  readonly actor: FighterState;
  readonly enemy: FighterState | null;
  readonly reach: Reach;
};

type SkillKeys = Pick<ReadonlySet<string>, "has">;

const NO_SKILL_KEYS: SkillKeys = new Set<string>();

const skillKeys = (step: TacticStep): SkillKeys =>
  step === "attack" || step === "step" ? NO_SKILL_KEYS : step.effects;

const hasBuffFrom = (
  holder: FighterState | null,
  source: FighterState,
  keys: SkillKeys,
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
  keys: SkillKeys,
) =>
  keys.has(FROST_BOOST) &&
  enemy !== null &&
  enemy.frostSlow?.source === source.index &&
  isSlowed(enemy);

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

const affected = (
  state: FighterState,
  status: Extract<TacticCondition, { kind: "status" }>["status"],
) => {
  switch (status) {
    case "poison":
      return state.poison !== null;
    case "wound":
      return state.wound !== null;
    case "fire":
    case "light":
      return state.skillDots.has(status);
    case "stun":
      return state.stunned;
    case "curse":
      return state.cursed;
    case "injure":
      return state.injure !== null;
    case "frost":
      return state.frostSlow !== null;
    case "anguish":
      return state.anguish !== null;
    case "immune":
      return isImmune(state);
  }
};

const compareResource = (
  condition: Extract<TacticCondition, { kind: "compare" }>,
  subject: FighterState,
  view: TacticView,
) => {
  const { resource, operator, amount, percent } = condition;
  let value: number;

  switch (resource) {
    case "turn":
      value = subject.moves + Number(!condition.enemy);
      break;
    case "distance":
      if (!view.enemy) return false;
      value = Math.max(0, combatDistance(view.actor, view.enemy));
      break;
    case "combo":
      value = subject.comboPoints;
      break;
    default: {
      value = resource === "armor" ? currentArmor(subject) : subject[resource];

      if (percent) {
        const base = subject.combatant[resource];

        if (base <= 0) return false;
        value = (100 * value) / base;
      }
    }
  }

  switch (operator) {
    case "<":
      return value < amount;
    case "≤":
      return value <= amount;
    case "=":
      return value === amount;
    case "≠":
      return value !== amount;
    case "≥":
      return value >= amount;
    case ">":
      return value > amount;
  }
};

const reactionHolds = (
  condition: Extract<TacticCondition, { enemy: boolean }>,
  view: TacticView,
) => {
  const { actor, enemy } = view;
  const subject = condition.enemy ? enemy : actor;

  if (!subject) return false;

  switch (condition.kind) {
    case "previous":
      return (
        subject.moves > 0 &&
        (subject.previousSkill?.id === condition.skillId) === condition.active
      );
    case "status":
      return affected(subject, condition.status) === condition.active;
    case "parity": {
      const turn = subject.moves + Number(!condition.enemy);

      return turn > 0 && (turn % 2 === 0) === condition.even;
    }

    case "compare":
      return compareResource(condition, subject, view);
  }
};

const holds = (
  condition: TacticCondition,
  step: TacticStep,
  view: TacticView,
): boolean => {
  const { actor, enemy } = view;

  switch (condition.kind) {
    case "previous":
    case "status":
    case "parity":
    case "compare":
      return reactionHolds(condition, view);
    case "ownHp":
    case "enemyHp": {
      const subject = condition.kind === "ownHp" ? actor : enemy;

      if (subject === null) return false;

      return condition.below
        ? healthShare(subject) < condition.percent
        : healthShare(subject) >= condition.percent;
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

const preferredWeight = (actor: FighterState, step: TacticStep) =>
  step === "attack" || step === "step"
    ? 1
    : (policyOf(actor).weights.get(step.id) ?? 1);

export const strikeWeight = (actor: FighterState, step: TacticStep) => {
  const weight = preferredWeight(actor, step);

  const model = actor.opponentModel;

  if (!model || step === "attack" || step === "step") return weight;

  if (!model.broken && policyOf(actor).fastStrikes) return weight;

  const speed = 1 + (step.effects.get("sa_per")?.value ?? 0) / 100;

  return (
    speed * (model.broken && step.effects.has("active_acdmg_per") ? 1 : weight)
  );
};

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

const hasAny = (skill: ActiveSkill, keys: ReadonlySet<string>) => {
  for (const key of skill.effects.keys()) {
    if (keys.has(key)) return true;
  }

  return false;
};

const lastingKeysOf = (skill: ActiveSkill, keys: ReadonlySet<string>) =>
  new Set(
    [...skill.effects].flatMap(([key, effect]) =>
      effect.turns > 1 && keys.has(key) ? [key] : [],
    ),
  );

const keepsUp = (skill: ActiveSkill, keys: ReadonlySet<string>) => {
  for (const [key, effect] of skill.effects) {
    if (effect.turns > 1 && keys.has(key)) return true;
  }

  return false;
};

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

  const settings = policyOf(actor);

  return actor.combatant.tactics.actives.some((skill) => {
    const held = actor[skill.resource];
    const cost = skill.cost;

    return (
      skill !== restoring &&
      !settings.idle.has(skill.id) &&
      cost > held &&
      cost <= held + restored[skill.resource]
    );
  });
};

const occasionOf = (
  skill: ActiveSkill,
  { actor, enemy }: TacticView,
  settings: AiPolicy,
): number | null => {
  const bandage = skill.effects.get("bandage_per");
  const needsHealing = healthShare(actor) < settings.healBelow;

  if (bandage) return needsHealing ? 0 : null;

  if (needsHealing && healsItself(skill)) return 0;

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

export const canOpenWith = (skill: ActiveSkill) =>
  !isComboFinisher(skill) &&
  !healsItself(skill) &&
  !restoresItself(skill) &&
  !hasAny(skill, CLEANSE_KEYS);

export const canRescue = (skill: ActiveSkill) =>
  healsItself(skill) ||
  skill.effects.has("immunity_to_dmg") ||
  skill.effects.has("stun");

export const openingAttacks = (actives: readonly ActiveSkill[]) =>
  actives.filter((skill) => skill.attacks && canOpenWith(skill));

export const PLAN_THRESHOLDS = { healBelow: 80, pressBelow: 20 } as const;

const openingSkill = (actor: FighterState) => {
  if (actor.moves === 0) return policyOf(actor).opener;

  return actor.moves === 1 ? policyOf(actor).followUp : undefined;
};

const urgencyOf = (skill: ActiveSkill, view: TacticView): number | null => {
  const { actor } = view;
  const settings = policyOf(actor);
  const finisher = isComboFinisher(skill);

  if (finisher && actor.comboPoints === 0) return null;

  if (settings.rescue === skill.id && skill.effects.has("immunity_to_dmg"))
    return null;

  if (openingSkill(actor) === skill.id) return 0;

  const occasion = occasionOf(skill, view, settings);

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

export const takeable = ({ actor, reach }: TacticView): TacticStep[] => {
  const { idle } = policyOf(actor);

  const skills = actor.combatant.tactics.actives.filter(
    (skill: ActiveSkill) =>
      !idle.has(skill.id) &&
      availabilityOf(actor, skill, reach) === "take" &&
      bandageFits(actor, skill),
  );

  if (availabilityOf(actor, "attack", reach) === "take") {
    return ["attack", ...skills];
  }

  return availabilityOf(actor, "step", reach) === "take"
    ? ["step", ...skills]
    : skills;
};

const REASONS = [
  "heal",
  "cleanse",
  "restore",
  "buff",
  "debuff",
  "finisher",
] as const;

export type AiReason =
  | "lookahead"
  | "lesson"
  | (typeof REASONS)[number]
  | "pressure"
  | "closing"
  | "anticipated"
  | "rescue"
  | "press"
  | "reserve"
  | "immune"
  | "opener"
  | "combo"
  | "strike"
  | "preferred"
  | "approach";

type ChooseHit = (
  steps: readonly TacticStep[],
  goal?: "weighted" | "damage",
) => TacticStep | null;

const chooseStrike = (
  view: TacticView,
  candidates: TacticStep[],
  limited: boolean,
  hardestHit: ChooseHit,
  explain?: (reason: AiReason) => void,
): TacticStep | null => {
  const strikes = candidates.filter(
    (step) => step === "attack" || step === "step" || isStrikeSkill(step),
  );

  const builders = strikes.filter(
    (step) => step !== "attack" && step !== "step" && buildsCombo(step),
  );

  const savesForFinisher =
    builders.length > 0 &&
    view.actor.combatant.tactics.actives.some(
      (skill) =>
        isComboFinisher(skill) && !policyOf(view.actor).idle.has(skill.id),
    );

  const step = hardestHit(savesForFinisher ? builders : strikes);

  if (step && limited) {
    explain?.(view.enemy && isImmune(view.enemy) ? "immune" : "reserve");

    return step;
  }

  if (step)
    explain?.(
      step === "step"
        ? "approach"
        : savesForFinisher
          ? "combo"
          : preferredWeight(view.actor, step) > 1
            ? "preferred"
            : "strike",
    );

  return step;
};

const pressureAction = (
  view: TacticView,
  policy: AiPolicy,
  candidates: TacticStep[],
  explain?: (reason: AiReason) => void,
) => {
  const pressure = policy.pressure;

  if (
    pressure &&
    view.enemy &&
    openingSkill(view.actor) === undefined &&
    !isImmune(view.enemy)
  ) {
    const closing = closingDuel(view.actor, view.enemy);
    const id = closing ? pressure.late : pressure.early;

    const strike = candidates.find(
      (step) => step !== "step" && step !== "attack" && step.id === id,
    );

    if (strike) {
      explain?.(closing ? "closing" : "pressure");

      return strike;
    }
  }
};

export const situationalStep = (
  view: TacticView,
  hardestHit: ChooseHit,
  explain?: (reason: AiReason) => void,
): TacticStep | null => {
  const policy = policyOf(view.actor);
  const available = takeable(view);
  const candidates = plannedCandidates(view, available, policy);
  const rescue = rescueAction(view, candidates, policy);

  if (rescue) {
    explain?.(
      view.actor.damageSinceDecision >= view.actor.hp
        ? "rescue"
        : "anticipated",
    );

    return rescue;
  }

  if (canPress(view, policy)) {
    const attacks = available.filter(
      (step) =>
        step === "attack" ||
        (step !== "step" &&
          (isStrikeSkill(step) ||
            (step.attacks &&
              isComboFinisher(step) &&
              view.actor.comboPoints > 0))),
    );

    const attack = hardestHit(attacks, "damage");

    if (attack) {
      explain?.("press");

      return attack;
    }
  }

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
  );

  if (urgent.urgency > 2 && urgent.urgency !== 5) {
    const attack = pressureAction(view, policy, candidates, explain);

    if (attack) return attack;
  }

  if (urgent.skill) {
    explain?.(
      openingSkill(view.actor) === urgent.skill.id
        ? "opener"
        : (REASONS[urgent.urgency] ?? "strike"),
    );

    return urgent.skill;
  }

  return chooseStrike(
    view,
    candidates,
    available.length > candidates.length,
    hardestHit,
    explain,
  );
};
