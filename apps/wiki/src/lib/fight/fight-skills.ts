import { NORMAL_ATTACK, STEP_FORWARD } from "@lootlog/domain/battle-mastery";
import type {
  AiKnowledge,
  TacticConditionGroup,
  TacticFallback,
} from "@lootlog/domain/battle-tactics";

import type { Combatant } from "./fight-state";

type ActiveEffect = { readonly value: number; readonly turns: number };

export type SkillTerms = {
  readonly resource: "energy" | "mana";
  readonly cost: number;
  readonly cooldown: number;
};

export type ActiveSkill = SkillTerms & {
  readonly publicEstimate?: SkillTerms;
  readonly id: number;
  readonly name: string;
  readonly selfCast: boolean;
  readonly melee: boolean;
  readonly attacks: boolean;
  readonly effects: ReadonlyMap<string, ActiveEffect>;
  readonly logged: readonly (readonly [string, number | null])[];
};

export type ComboGain = {
  readonly crit: number;
  readonly pierce: number;
  readonly wound: number;
  readonly block: number;
};

type Buff = {
  key: string;
  value: number;
  turnsLeft: number;
  source: number;
  age: number;
  pending: boolean;
  fresh: boolean;
};

export type TacticStep = ActiveSkill | "attack" | "step";

export const actionOf = (step: TacticStep) => {
  if (step === "attack") return NORMAL_ATTACK;

  return step === "step" ? STEP_FORWARD : step.id;
};

type MasteryStep = TacticStep | null;

export type MasteryQueue = {
  readonly steps: readonly MasteryStep[];
  readonly repeat: boolean;
};

export const NO_MASTERY: MasteryQueue = { steps: [], repeat: false };

export type TacticRuleStep = {
  readonly step: TacticStep;
  readonly groups: readonly TacticConditionGroup[];
  readonly source: number;
};

export type DuelLesson = {
  readonly action: number | "attack";
  readonly replacement: number | "attack";
  readonly healthBand: number;
  readonly enemyBand: number;
};

export type AiPolicy = {
  readonly fromSelfPlay?: string;
  readonly lesson?: DuelLesson;
  readonly planAhead?: "danger" | "closing";
  readonly adaptStyle?: boolean;
  readonly estimate?: Combatant;
  readonly fastStrikes?: boolean;
  readonly pressure?: { early: number; late: number };
  readonly reserve?: number;
  readonly rescue?: number;
  readonly pressBelow?: number;
  readonly opener?: number;
  readonly followUp?: number;
  readonly idle: ReadonlySet<number>;
  readonly weights: ReadonlyMap<number, number>;
  readonly finishAt: ReadonlyMap<number, number>;
  readonly healBelow: number;
  readonly restoreBelow: number;
};

export type PracticePlan = Partial<
  Pick<
    AiPolicy,
    | "opener"
    | "followUp"
    | "pressure"
    | "reserve"
    | "rescue"
    | "pressBelow"
    | "healBelow"
  >
>;

export const fitsPlan = (
  actor: Combatant,
  plan: PracticePlan,
  start: AiPolicy,
) => {
  const skills = new Set(actor.tactics.actives.map((skill) => skill.id));

  const required = [
    plan.opener,
    plan.followUp,
    plan.pressure?.early,
    plan.pressure?.late,
    plan.reserve,
    plan.rescue,
  ];

  return !required.some(
    (id) => id !== undefined && (!skills.has(id) || start.idle.has(id)),
  );
};

export type Tactics = {
  readonly knowledge?: AiKnowledge;
  readonly aiDepth?: "fast" | "deep";
  readonly rules: readonly TacticRuleStep[];
  readonly fallback: TacticFallback;
  readonly actives: readonly ActiveSkill[];
  readonly policy?: AiPolicy;
  readonly startingPolicy?: AiPolicy;
};

export const NO_TACTICS: Tactics = {
  rules: [],
  fallback: "queue",
  actives: [],
};

export type SkillUserState = {
  index: number;
  combatant: {
    readonly hp: number;
    readonly energy: number;
    readonly mana: number;
    readonly mastery: MasteryQueue;
  };
  hp: number;
  masteryCursor: number;
  energy: number;
  mana: number;
  energyRestores: number;
  healUses: Map<string, number>;
  comboPoints: number;
  cooldowns: Map<ActiveSkill, number>;
  previousSkill: ActiveSkill | null;
  castThisTurn: ActiveSkill | null;
  buffs: Buff[];
  skillUses: Map<string, number>;
};

const COMBO_POINT_CAP = 5;

const SUNSHIELD_DECAY_PER_TURN = 0.2;

const ATTACK_EFFECTS = [
  "add_attacks",
  "lowdmg_self",
  "adddmg_physical-perw",
  "adddmg_fire-perw",
  "active_decevade_per",
  "active_decblock_per",
  "red-sa",
  "poisonbon_poison-perw",
  "active_wound_per",
  "combo_dmg_hpp-target",
  "active_acdmg_per",
  "active_acdmg_physical-perw",
  "active_add_light_cumulaction",
  "active_absorbdest_per",
  "slowfreeze_per",
  "freeze",
  "stun",
  "lowdmg_enemy",
  "combo_lowdmg_enemy",
  "dmg_evade_hpp-target_light",
  "dmg_evade_hpp-target",
  "dmg-swing_absolute-perw",
];

export const SELF_BUFFS: ReadonlySet<string> = new Set([
  "active_crit",
  "sa_per",
  "sa2_per",
  "perdmg",
  "resfire_per",
  "resfrost_per",
  "reslight_per",
  "ac_per",
  "acshield_per",
  "active_block_per",
  "antidote",
  "achpp_per",
  "active_redstun",
  "immunity_to_dmg",
  "vamp_time_per",
  "en-regen",
  "lightshield_per",
  "sunshield_per",
  "energyout",
]);

export const TEAM_BUFF_CASTER_SHARE: ReadonlyMap<string, number> = new Map([
  ["critval-allies", 1],
  ["critmval-allies", 1],
  ["perdmg-allies", 0.5],
  ["aura-sa_per", 0.5],
  ["aura-ac_per", 0.5],
  ["aura-resall", 0.5],
  ["aura-adddmg2_per-meele_physical", 1],
  ["active_crit-allies", 0.5],
]);

export const TARGET_DEBUFFS: ReadonlySet<string> = new Set([
  "disturb_crit",
  "disturb_pierce",
  "stinkbomb_crit",
  "stinkbomb_pierce",
  "taken_dmg_per",
]);

export const ENEMY_TEAM_DEBUFFS: ReadonlySet<string> = new Set([
  "taken_dmg_per-all",
  "critval-enemies",
  "critmval-enemies",
  "allslow_per",
  "active_decblock_per-enemies",
  "alllowdmg",
  "lowheal_per-enemies",
  "shout",
]);

const CAST_EFFECTS = [
  "energyrestore_per",
  "combo_energyrestore_per",
  "manarestore_per",
  "bandage_per",
  "heal_per",
  "healall_per",
  "combo_heal_per",
  "removestun-allies",
  "removedot-allies",
  "dmg-target_absolute",
  "manaendest",
  "stealmana_per",
  "dmg-target_fire-perw",
];

const COMBO_EFFECTS = ["combo-skill", "combo-max"];

const TIMING_ONLY_EFFECTS = new Set([
  "lowdmg_self",
  "doublecastcost_per",
  ...COMBO_EFFECTS,
]);

export const SIMULATED_ACTIVE_EFFECTS: ReadonlySet<string> = new Set([
  ...ATTACK_EFFECTS,
  ...SELF_BUFFS,
  ...TEAM_BUFF_CASTER_SHARE.keys(),
  ...TARGET_DEBUFFS,
  ...ENEMY_TEAM_DEBUFFS,
  ...CAST_EFFECTS,
  ...TIMING_ONLY_EFFECTS,
]);

export const isSimulatedActive = (skill: ActiveSkill) =>
  [...skill.effects.keys()].some(
    (key) => SIMULATED_ACTIVE_EFFECTS.has(key) && !TIMING_ONLY_EFFECTS.has(key),
  );

export const isComboFinisher = (skill: ActiveSkill) =>
  skill.effects.has("combo-max");

const DECAY_PER_TURN: ReadonlyMap<string, number> = new Map([
  ["sunshield_per", SUNSHIELD_DECAY_PER_TURN],
]);

const buffValue = (buff: Buff) =>
  buff.value * Math.max(0, 1 - (DECAY_PER_TURN.get(buff.key) ?? 0) * buff.age);

const NEXT_TURN_BUFFS: ReadonlySet<string> = new Set([
  "critsa",
  "sa_per",
  "sa2_per",
]);

const strongestSources = (
  state: Pick<SkillUserState, "buffs">,
  key: string,
) => {
  let sources = 0;
  let strongest = 0;
  let runnerUp = 0;

  for (const buff of state.buffs) {
    if (buff.key !== key || buff.pending) continue;

    const value = buffValue(buff);

    if (sources === 0 || Math.abs(value) > Math.abs(strongest)) {
      runnerUp = strongest;
      strongest = value;
    } else if (sources === 1 || Math.abs(value) > Math.abs(runnerUp)) {
      runnerUp = value;
    }

    sources += 1;
  }

  return strongest + runnerUp;
};

export const buffSum = (
  state: Pick<SkillUserState, "buffs">,
  keys: readonly string[],
) => {
  if (state.buffs.length === 0) return 0;

  if (keys.length === 1 && keys[0] !== undefined)
    return strongestSources(state, keys[0]);

  let total = 0;

  for (const key of keys) total += strongestSources(state, key);

  return total;
};

export const buffTotal = (
  state: Pick<SkillUserState, "buffs">,
  ...keys: readonly string[]
) => buffSum(state, keys);

export const hasBuff = (state: Pick<SkillUserState, "buffs">, key: string) =>
  state.buffs.some((buff) => buff.key === key);

export const addBuff = (
  state: Pick<SkillUserState, "buffs">,
  key: string,
  value: number,
  turns: number,
  source: number,
  fresh = false,
) => {
  const pending = NEXT_TURN_BUFFS.has(key);

  state.buffs = state.buffs.filter(
    (buff) =>
      buff.key !== key || buff.source !== source || (pending && !buff.pending),
  );
  state.buffs.push({
    key,
    value,
    turnsLeft: Math.max(1, turns),
    source,
    age: 0,
    pending,
    fresh,
  });
};

export type ActionPlan = {
  skill: ActiveSkill | null;
  comboSpent: number;
  effect: (key: string) => number;
  turns: (key: string) => number;
};

export const NO_SKILL: ActionPlan = {
  skill: null,
  comboSpent: 0,
  effect: () => 0,
  turns: () => 1,
};

export const skillCost = (state: SkillUserState, skill: ActiveSkill) =>
  skill.cost *
  (1 +
    (state.previousSkill === skill
      ? (skill.effects.get("doublecastcost_per")?.value ?? 0)
      : 0) /
      100);

const canUse = (state: SkillUserState, skill: ActiveSkill) =>
  (state.cooldowns.get(skill) ?? 0) <= 0 &&
  (skill.resource === "energy" ? state.energy : state.mana) >=
    skillCost(state, skill);

const planFor = (state: SkillUserState, skill: ActiveSkill): ActionPlan => ({
  skill,
  comboSpent: isComboFinisher(skill)
    ? Math.min(state.comboPoints, skill.effects.get("combo-max")?.value ?? 0)
    : 0,
  effect: (key) => skill.effects.get(key)?.value ?? 0,
  turns: (key) => skill.effects.get(key)?.turns ?? 1,
});

export type Reach = {
  readonly reachesEnemy: boolean;
  readonly meleeContact: boolean;
  readonly canStep: boolean;
};

export type StepAvailability = "take" | "approach" | "skip";

const inRange = (
  step: ActiveSkill | "attack",
  { reachesEnemy, meleeContact }: Reach,
) => {
  if (step === "attack") return reachesEnemy;

  if (step.melee) return meleeContact;

  return step.selfCast || !step.attacks || reachesEnemy;
};

export const availabilityOf = (
  state: SkillUserState,
  step: NonNullable<MasteryStep>,
  reach: Reach,
): StepAvailability => {
  if (step === "step") return reach.canStep ? "take" : "skip";

  if (step !== "attack" && !canUse(state, step)) return "skip";

  if (inRange(step, reach)) return "take";

  return reach.canStep ? "approach" : "skip";
};

export const stepPlan = (
  state: SkillUserState,
  step: TacticStep,
): ActionPlan | "step" => {
  if (step === "attack") return NO_SKILL;

  return step === "step" ? step : planFor(state, step);
};

export const takeAction = (
  state: SkillUserState,
  reach: Reach,
): ActionPlan | "step" => {
  const { steps, repeat } = state.combatant.mastery;
  const span = repeat ? steps.length : steps.length - state.masteryCursor;

  for (let offset = 0; offset < span; offset += 1) {
    const index = (state.masteryCursor + offset) % steps.length;
    const step = steps[index] ?? null;

    if (step === null) continue;

    const availability = availabilityOf(state, step, reach);

    if (availability === "skip") continue;

    if (availability === "approach") return "step";

    state.masteryCursor = repeat ? (index + 1) % steps.length : index + 1;

    return stepPlan(state, step);
  }

  return reach.reachesEnemy || !reach.canStep ? NO_SKILL : "step";
};

export const gainCombo = (state: SkillUserState, points: number) => {
  state.comboPoints = Math.min(COMBO_POINT_CAP, state.comboPoints + points);
};

export const paySkill = (
  state: SkillUserState,
  skill: ActiveSkill,
  plan: ActionPlan,
) => {
  const cost = skillCost(state, skill);

  if (skill.resource === "energy") state.energy -= cost;
  else state.mana -= cost;

  state.comboPoints -= plan.comboSpent;
  gainCombo(state, plan.effect("combo-skill"));

  state.cooldowns.set(skill, skill.cooldown + 1);
  state.castThisTurn = skill;
  state.skillUses.set(skill.name, (state.skillUses.get(skill.name) ?? 0) + 1);
};

export const tickCooldowns = (state: SkillUserState) => {
  for (const [skill, turns] of state.cooldowns) {
    state.cooldowns.set(skill, turns - 1);
  }
};

export const endSkillTurn = (state: SkillUserState) => {
  state.previousSkill = state.castThisTurn;
  state.castThisTurn = null;

  if (state.buffs.length === 0) return;

  let activated: Buff[] | undefined;
  let expired = false;

  for (const buff of state.buffs) {
    if (buff.pending) (activated ??= []).push(buff);

    if (buff.pending || buff.fresh) {
      buff.pending = false;
      buff.fresh = false;
    } else {
      buff.turnsLeft -= 1;
      buff.age += 1;
    }

    if (buff.turnsLeft <= 0) expired = true;
  }

  if (!expired && !activated) return;

  state.buffs = state.buffs.filter(
    (buff) =>
      buff.turnsLeft > 0 &&
      !activated?.some(
        (newer) =>
          newer !== buff &&
          newer.key === buff.key &&
          newer.source === buff.source,
      ),
  );
};
