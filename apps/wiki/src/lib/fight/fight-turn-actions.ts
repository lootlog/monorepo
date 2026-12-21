import {
  type ObservedOpponent,
  observeCast,
  observeRegeneration,
  observeStrike,
} from "./fight-opponent-model";
import { HOLY_TOUCH_HEAL_SHARE, LAST_HEAL_THRESHOLD } from "@/lib/calculators";
import { applyCast } from "./fight-cast";
import type { FightEvent, Targeting } from "./fight-events";
import {
  buffTotal,
  endSkillTurn,
  NO_SKILL,
  paySkill,
  type ActionPlan,
  type ActiveSkill,
  type Reach,
} from "./fight-skills";
import type { FightLuck, TurnRolls } from "./fight-random";
import type { AiReason } from "./fight-tactics";
import {
  canStepForward,
  type PassiveEffects,
  healBy,
  isImmune,
  inMeleeContact,
  reaches,
  takeDamage,
  type FighterState,
} from "./fight-state";
import { tickDamageOverTime } from "./fight-damage-over-time";
import { strikeChances } from "./fight-chances";
import {
  unavoidableWeakeningFactor,
  weaponlessUnavoidableFactor,
} from "./fight-hit-effects";
import { strike, type Strike } from "./fight-strike";
import { clamp } from "es-toolkit";

export type EventSink = (event: FightEvent) => void;

const FAST_ARROW_TIME_FACTOR = 0.25;

const HEAL_DECAY = 0.05;

const tryLastHeal = (state: FighterState, luck: FightLuck) => {
  const range = state.combatant.legendary.lastheal;

  if (
    !range ||
    !state.alive ||
    state.lastHealUsed ||
    state.hp >= (LAST_HEAL_THRESHOLD / 100) * state.combatant.hp
  ) {
    return 0;
  }

  state.lastHealUsed = true;

  const share =
    Math.round(range.min) +
    Math.floor(
      luck.once("lastHeal", state.index) *
        (Math.round(range.max) - Math.round(range.min) + 1),
    );

  return healBy(state, (share / 100) * state.combatant.hp - state.hp);
};

const lastHealsOf = (
  states: readonly FighterState[],
  luck: FightLuck,
  hits: readonly { readonly target: number }[],
) =>
  hits.map(({ target }) => {
    const state = states[target];

    return state ? tryLastHeal(state, luck) : 0;
  });

const lastHealsAfter = (
  { states, luck }: Turn,
  attacker: FighterState,
  defender: FighterState,
  hit: Strike,
) => ({
  lastHeal: tryLastHeal(defender, luck),
  reflectLastHeal: hit.reflected > 0 ? tryLastHeal(attacker, luck) : 0,
  swingLastHeals: lastHealsOf(states, luck, hit.swings),
});

const teamTotal = (
  team: readonly FighterState[],
  effect: (passives: PassiveEffects) => number,
) =>
  team.reduce((total, member) => total + effect(member.combatant.passives), 0);

const healingModifier = (
  state: FighterState,
  allies: readonly FighterState[],
  enemies: readonly FighterState[],
) =>
  1 +
  (state.combatant.healingBonus +
    teamTotal(allies, (passives) => passives.allyHealing) -
    teamTotal(enemies, (passives) => passives.enemyHealing) -
    state.healCut) /
    100;

const applyHealing = (
  state: FighterState,
  allies: readonly FighterState[],
  enemies: readonly FighterState[],
) => {
  const base =
    Math.max(
      0,
      state.combatant.healing - (state.enemyHealingCut?.amount ?? 0),
    ) * Math.max(0, healingModifier(state, allies, enemies));

  if (base <= 0 || state.hp >= state.combatant.hp) return 0;

  const decayed =
    base *
    (1 -
      HEAL_DECAY * state.healTriggers +
      buffTotal(state, "sunshield_per") / 100);

  if (decayed <= 0) return 0;

  state.healTriggers += 1;

  const healed = Math.min(
    state.combatant.hp - state.hp,
    Math.max(0, Math.floor(decayed)),
  );

  state.hp += healed;
  state.healed += healed;

  return healed;
};

export const pickTarget = (
  actor: FighterState,
  enemies: readonly FighterState[],
  targeting: Targeting,
  rolled: () => number,
  inRange: (enemy: FighterState) => boolean = (enemy) => reaches(actor, enemy),
) => {
  if (enemies.length === 1 && targeting !== "random") {
    const only = enemies[0];

    return only?.alive && inRange(only) ? only : null;
  }

  const alive = enemies.filter((enemy) => enemy.alive);

  const taunting = alive.find((enemy) =>
    actor.buffs.some(
      (buff) => buff.key === "shout" && buff.source === enemy.index,
    ),
  );

  const reachable = (taunting ? [taunting] : alive).filter(inRange);

  if (reachable.length === 0) return null;

  if (targeting === "random")
    return reachable[Math.floor(rolled() * reachable.length)] ?? null;

  return reachable.reduce((target, enemy) =>
    enemy.combatant.level <= target.combatant.level ? enemy : target,
  );
};

const reachesEnemy = (actor: FighterState, enemies: readonly FighterState[]) =>
  pickTarget(actor, enemies, "lowestLevel", () => 0) !== null;

export const endTurn = (state: FighterState) => {
  endSkillTurn(state);

  if (state.frostSlow) {
    state.frostSlow.turnsLeft -= 1;
    state.frostSlow.boostTurnsLeft -= 1;

    if (state.frostSlow.turnsLeft <= 0) state.frostSlow = null;
  }

  if (state.critSlowTurns > 0) state.critSlowTurns -= 1;

  if (state.enemyHealingCut) {
    state.enemyHealingCut.turnsLeft -= 1;

    if (state.enemyHealingCut.turnsLeft <= 0) state.enemyHealingCut = null;
  }

  state.mana = Math.min(
    state.combatant.mana,
    state.mana + state.combatant.passives.manaGain,
  );
  state.energy = Math.min(
    state.combatant.energy,
    state.energy + state.combatant.energyGain,
  );
};

const MAX_STUN_REDUCTION = 90;

export const stunReduction = (state: FighterState) =>
  clamp(
    state.combatant.stunReduction + buffTotal(state, "active_redstun"),
    0,
    MAX_STUN_REDUCTION,
  ) / 100;

export type Turn = {
  aiReason?: AiReason;
  observation?: ObservedOpponent;
  actor: FighterState;
  states: readonly FighterState[];
  allies: readonly FighterState[];
  enemies: readonly FighterState[];
  targeting: Targeting;
  luck: FightLuck;
  rolls: TurnRolls;
  record: EventSink | undefined;
  openTurn: (() => EventSink) | undefined;
  inspect: boolean;
  hpOf: () => number[];
};

export const startTurn = (turn: Turn) => {
  const { actor, allies, enemies, luck, record, hpOf } = turn;
  const healCut = actor.healCut;
  const healed = applyHealing(actor, allies, enemies);

  actor.healCut = 0;

  if (record && healed > 0) {
    record({
      kind: "heal",
      actor: actor.index,
      amount: healed,
      cut: healCut,
      hp: hpOf(),
    });
  }

  const regenerated = buffTotal(actor, "en-regen");

  actor.energy = Math.min(actor.combatant.energy, actor.energy + regenerated);

  if (regenerated && enemies[0]?.opponentModel)
    observeRegeneration(enemies[0].opponentModel, regenerated);

  if (record && regenerated > 0) {
    record({
      kind: "energyRegen",
      actor: actor.index,
      amount: regenerated,
      hp: hpOf(),
    });
  }

  if (actor.holyTouchTurns > 0) {
    actor.holyTouchTurns -= 1;

    const amount = healBy(actor, HOLY_TOUCH_HEAL_SHARE * actor.combatant.hp);

    record?.({
      kind: "holyTouchHeal",
      actor: actor.index,
      amount,
      hp: hpOf(),
    });
  }

  const ticks = tickDamageOverTime(actor, turn.states);

  const lastHeal = ticks.reduce((healed, tick) => {
    takeDamage(actor, tick.damage);

    return healed + tryLastHeal(actor, luck);
  }, 0);

  if (record && (ticks.length > 0 || lastHeal > 0)) {
    record({
      kind: "damageOverTime",
      actor: actor.index,
      ticks,
      immune: isImmune(actor),
      lastHeal,
      hp: hpOf(),
    });
  }
};

const comboDamageTo = (
  actor: FighterState,
  target: FighterState,
  plan: ActionPlan,
) =>
  plan.comboSpent > 0
    ? Math.round(
        ((plan.effect("combo_dmg_hpp-target") * plan.comboSpent) / 100) *
          target.combatant.hp *
          weaponlessUnavoidableFactor(actor) *
          unavoidableWeakeningFactor(actor, target),
      )
    : 0;

const castSkill = (
  {
    actor,
    allies,
    enemies,
    states,
    luck,
    rolls,
    record,
    hpOf,
    aiReason,
    observation,
  }: Turn,
  skill: ActiveSkill,
  plan: ActionPlan,
  enemy: FighterState | null,
) => {
  paySkill(actor, skill, plan);

  const outcome = applyCast({
    caster: actor,
    target: enemy,
    allies,
    enemies,
    skill,
    plan,
    rolls: rolls.turn,
  });

  const observer = enemies[0];

  if (observer && (observer.opponentModel || actor.opponentModel))
    observeCast(actor, observer, skill.publicEstimate, outcome);

  const target = enemy ?? actor;

  const comboDamage =
    target === actor || isImmune(target)
      ? 0
      : comboDamageTo(actor, target, plan);

  takeDamage(target, comboDamage);
  actor.damageDealt += comboDamage;

  const lastHeal =
    comboDamage + outcome.flatDamage > 0 ? tryLastHeal(target, luck) : 0;

  const swingLastHeals = lastHealsOf(states, luck, outcome.swings);

  record?.({
    kind: "skill",
    aiReason,
    observation,
    actor: actor.index,
    target: target.index,
    skill,
    ...outcome,
    comboSpent: plan.comboSpent,
    comboDamage,
    lastHeal,
    swingLastHeals,
    hp: hpOf(),
  });

  return 1 - plan.effect("red-sa") / 100;
};

const MAX_COUNTER_CHAIN = 10;

const forcedTurnOf = (turn: Turn, actor: FighterState): Turn => {
  const sameTeam = actor.team === turn.actor.team;

  return {
    ...turn,
    aiReason: undefined,
    observation: undefined,
    actor,
    rolls: turn.luck.turn(actor.index, true),
    allies: sameTeam ? turn.allies : turn.enemies,
    enemies: sameTeam ? turn.enemies : turn.allies,
    record: turn.openTurn?.(),
  };
};

const takeForcedTurn = (
  turn: Turn,
  attacker: FighterState,
  defender: FighterState,
): Strike | null => {
  const forcedTurn = forcedTurnOf(turn, attacker);
  const { rolls, record, hpOf } = forcedTurn;

  startTurn(forcedTurn);

  if (!attacker.alive) return null;

  if (attacker.cursed) {
    attacker.cursed = false;
    record?.({ kind: "lostTurn", actor: attacker.index, stunReduction: 0 });

    return null;
  }

  if (!reaches(attacker, defender)) {
    if (canStepForward(attacker)) stepForward(forcedTurn);

    return null;
  }

  const chances = turn.inspect
    ? strikeChances(attacker, defender, NO_SKILL)
    : null;

  const hit = strike(attacker, defender, NO_SKILL, rolls.strike(0));

  if (attacker.opponentModel || defender.opponentModel)
    observeStrike(attacker, defender, hit);
  const lastHeals = lastHealsAfter(forcedTurn, attacker, defender, hit);

  record?.({
    kind: "strike",
    chances,
    actor: attacker.index,
    target: defender.index,
    fastArrow: false,
    ...hit,
    ...lastHeals,
    hp: hpOf(),
  });

  return hit;
};

const counterAttack = (
  turn: Turn,
  countering: FighterState,
  target: FighterState,
) => {
  let attacker = countering;
  let defender = target;

  for (let chain = 0; chain < MAX_COUNTER_CHAIN; chain += 1) {
    if (!attacker.alive || !defender.alive) return;

    const hit = takeForcedTurn(turn, attacker, defender);

    endTurn(attacker);

    if (defender.opponentModel) observeRegeneration(defender.opponentModel);

    if (!hit?.countered) return;

    [attacker, defender] = [defender, attacker];
  }
};

const attack = (
  turn: Turn,
  plan: ActionPlan,
  skillTarget: FighterState | null,
) => {
  const { actor, enemies, targeting, rolls, record, hpOf } = turn;
  const attacks = 1 + plan.effect("add_attacks");

  const fastArrow =
    rolls.turn("fastArrow") < actor.combatant.fastArrowChance / 100;

  for (let index = 0; index < attacks; index += 1) {
    const target = skillTarget?.alive
      ? skillTarget
      : pickTarget(actor, enemies, targeting, () =>
          rolls.turn("target", index),
        );

    if (target === null || !actor.alive) break;

    const chances = turn.inspect ? strikeChances(actor, target, plan) : null;

    const hit = strike(
      actor,
      target,
      plan,
      rolls.strike(index),
      enemies.filter((enemy) => enemy !== target),
      index === attacks - 1,
    );

    if (actor.opponentModel || target.opponentModel)
      observeStrike(actor, target, hit);

    const lastHeals = lastHealsAfter(turn, actor, target, hit);

    record?.({
      kind: "strike",
      observation: !plan.skill && index === 0 ? turn.observation : undefined,
      aiReason: !plan.skill && index === 0 ? turn.aiReason : undefined,
      chances,
      actor: actor.index,
      target: target.index,
      fastArrow: fastArrow && index === 0,
      ...hit,
      ...lastHeals,
      hp: hpOf(),
    });

    if (hit.countered) counterAttack(turn, target, actor);

    if (hit.glare && index < attacks - 1) {
      actor.cursed = false;
      record?.({ kind: "lostTurn", actor: actor.index, stunReduction: 0 });
      break;
    }
  }

  return fastArrow ? FAST_ARROW_TIME_FACTOR : 1;
};

const stepForward = ({ actor, record, hpOf, aiReason, observation }: Turn) => {
  actor.stepsForward += 1;
  record?.({
    kind: "step",
    aiReason,
    observation,
    actor: actor.index,
    hp: hpOf(),
  });

  return 1;
};

const hasMeleeContact = ({ actor, enemies }: Turn) =>
  enemies.some((enemy) => enemy.alive && inMeleeContact(actor, enemy));

const skillRange =
  (actor: FighterState, skill: ActiveSkill) => (enemy: FighterState) => {
    if (skill.melee) return inMeleeContact(actor, enemy);

    return skill.attacks ? reaches(actor, enemy) : true;
  };

export const reachOf = (turn: Turn): Reach => ({
  reachesEnemy: reachesEnemy(turn.actor, turn.enemies),
  meleeContact: hasMeleeContact(turn),
  canStep: canStepForward(turn.actor),
});

export const perform = (turn: Turn, plan: ActionPlan | "step") => {
  if (plan === "step") return stepForward(turn);

  const skillTarget =
    plan.skill && !plan.skill.selfCast
      ? pickTarget(
          turn.actor,
          turn.enemies,
          "lowestLevel",
          () => 0,
          skillRange(turn.actor, plan.skill),
        )
      : null;

  const skillFactor = plan.skill
    ? castSkill(turn, plan.skill, plan, skillTarget)
    : 1;

  const attackFactor =
    plan.skill === null || plan.skill.attacks
      ? attack(turn, plan, skillTarget)
      : 1;

  return skillFactor * attackFactor;
};
