import { HOLY_TOUCH_HEAL_SHARE, LAST_HEAL_THRESHOLD } from "@/lib/calculators";
import { applyCast } from "./fight-cast";
import type {
  FightEvent,
  FightRecorder,
  FightResult,
  FightSetup,
  Targeting,
} from "./fight-events";
import {
  addBuff,
  buffTotal,
  endSkillTurn,
  NO_SKILL,
  paySkill,
  stepPlan,
  takeAction,
  tickCooldowns,
  type ActionPlan,
  type ActiveSkill,
  type Reach,
  type TacticStep,
} from "./fight-skills";
import {
  fightLuck,
  type FightLuck,
  streamLuck,
  type TurnRolls,
} from "./fight-random";
import { attackTime } from "./fight-attack-speed";
import {
  strikeWeight,
  matchingRule,
  situationalStep,
  type TacticView,
} from "./fight-tactics";
import {
  canStepForward,
  cloneFighterState,
  createState,
  withAllyHealth,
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

type EventSink = (event: FightEvent) => void;

const MOVES_PER_PLAYER = 75;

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

const pickTarget = (
  actor: FighterState,
  enemies: readonly FighterState[],
  targeting: Targeting,
  rolled: () => number,
  inRange: (enemy: FighterState) => boolean = (enemy) => reaches(actor, enemy),
) => {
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

const endTurn = (state: FighterState) => {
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

const isContested = (states: readonly FighterState[]) => {
  const team = states.find((state) => state.alive)?.team;

  return states.some((state) => state.alive && state.team !== team);
};

const MAX_STUN_REDUCTION = 90;

const stunReduction = (state: FighterState) =>
  clamp(
    state.combatant.stunReduction + buffTotal(state, "active_redstun"),
    0,
    MAX_STUN_REDUCTION,
  ) / 100;

const nextTurnTime = (state: FighterState) =>
  attackTime(state) * (state.stunned ? 1 - stunReduction(state) : 1);

type Turn = {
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

const nextActor = (states: readonly FighterState[], starter: number) => {
  let actor: FighterState | null = null;
  let actorPredicted = Infinity;

  for (const state of states) {
    if (!state.alive) continue;

    const predicted = state.clock + nextTurnTime(state);

    const winsTie =
      predicted === actorPredicted &&
      state.team === starter &&
      actor?.team !== starter;

    if (predicted < actorPredicted || winsTie) {
      actor = state;
      actorPredicted = predicted;
    }
  }

  return actor;
};

const startTurn = (turn: Turn) => {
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
  { actor, allies, enemies, states, luck, rolls, record, hpOf }: Turn,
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

  const target = enemy ?? actor;

  const comboDamage =
    target === actor || isImmune(target)
      ? 0
      : comboDamageTo(actor, target, plan);

  takeDamage(target, comboDamage);
  actor.damageDealt += comboDamage;

  const lastHeal =
    comboDamage + outcome.flatDamage > 0 ? tryLastHeal(target, luck) : 0;

  record?.({
    kind: "skill",
    actor: actor.index,
    target: target.index,
    skill,
    ...outcome,
    comboSpent: plan.comboSpent,
    comboDamage,
    lastHeal,
    swingLastHeals: lastHealsOf(states, luck, outcome.swings),
    hp: hpOf(),
  });

  return 1 - plan.effect("red-sa") / 100;
};

const MAX_COUNTER_CHAIN = 10;

const forcedTurnOf = (turn: Turn, actor: FighterState): Turn => {
  const sameTeam = actor.team === turn.actor.team;

  return {
    ...turn,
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

    const lastHeals = lastHealsAfter(turn, actor, target, hit);

    record?.({
      kind: "strike",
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

const stepForward = ({ actor, record, hpOf }: Turn) => {
  actor.stepsForward += 1;
  record?.({ kind: "step", actor: actor.index, hp: hpOf() });

  return 1;
};

const meleeEnemies = ({ actor, enemies }: Turn) =>
  enemies.filter((enemy) => enemy.alive && inMeleeContact(actor, enemy));

const skillRange =
  (actor: FighterState, skill: ActiveSkill) => (enemy: FighterState) => {
    if (skill.melee) return inMeleeContact(actor, enemy);

    return skill.attacks ? reaches(actor, enemy) : true;
  };

const reachOf = (turn: Turn): Reach => ({
  reachesEnemy: reachesEnemy(turn.actor, turn.enemies),
  meleeContact: meleeEnemies(turn).length > 0,
  canStep: canStepForward(turn.actor),
});

const perform = (turn: Turn, plan: ActionPlan | "step") => {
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

const act = (turn: Turn) => {
  const reach = reachOf(turn);

  const view: TacticView = {
    actor: turn.actor,
    enemy: pickTarget(
      turn.actor,
      turn.enemies,
      "lowestLevel",
      () => 0,
      () => true,
    ),
    reach,
  };

  const rule = matchingRule(view);

  if (rule) {
    turn.actor.ruleUses.set(
      rule.source,
      (turn.actor.ruleUses.get(rule.source) ?? 0) + 1,
    );
  }

  const step =
    rule?.step ??
    (turn.actor.combatant.tactics.fallback === "ai"
      ? situationalStep(view, hardestHit(turn))
      : null);

  return perform(
    turn,
    step === null ? takeAction(turn.actor, reach) : stepPlan(turn.actor, step),
  );
};

const teammates = (
  states: readonly FighterState[],
  same: boolean,
): readonly (readonly FighterState[])[] =>
  states.map((state) =>
    states.filter((other) => (other.team === state.team) === same),
  );

export const createFightStates = (setup: FightSetup): FighterState[] => {
  const states = withAllyHealth(setup.teams).flatMap((team, teamIndex) =>
    team.map((combatant) => createState(combatant, teamIndex, 0)),
  );

  states.forEach((state, index) => {
    state.index = index;
    state.levelAdvantage = setup.levelAdvantage ?? true;
  });

  const enemiesOf = teammates(states, false);

  for (const state of states) {
    const weakening = state.combatant.passives.poisonWeakening;

    if (weakening <= 0) continue;

    for (const enemy of enemiesOf[state.index] ?? []) {
      addBuff(enemy, "poison_lowdmg_per", weakening, Infinity, state.index);
    }
  }

  return states;
};

type Play = {
  readonly states: readonly FighterState[];
  readonly alliesOf: readonly (readonly FighterState[])[];
  readonly enemiesOf: readonly (readonly FighterState[])[];
  readonly targeting: Targeting;
  readonly luck: FightLuck;
  readonly openTurn: (() => EventSink) | undefined;
  readonly inspect: boolean;
};

const playOf = (
  states: readonly FighterState[],
  options: Omit<Play, "states" | "alliesOf" | "enemiesOf">,
): Play => ({
  ...options,
  states,
  alliesOf: teammates(states, true),
  enemiesOf: teammates(states, false),
});

const turnOf = (play: Play, actor: FighterState): Turn => ({
  actor,
  states: play.states,
  allies: play.alliesOf[actor.index] ?? [],
  enemies: play.enemiesOf[actor.index] ?? [],
  targeting: play.targeting,
  luck: play.luck,
  rolls: play.luck.turn(actor.index, false),
  record: play.openTurn?.(),
  openTurn: play.openTurn,
  inspect: play.inspect,
  hpOf: () => play.states.map((state) => state.hp),
});

const closeTurn = (actor: FighterState, timeFactor: number) => {
  actor.clock += attackTime(actor) * timeFactor;
  actor.moves += 1;
  tickCooldowns(actor);
  endTurn(actor);
};

const playTurn = (play: Play, actor: FighterState) => {
  const turn = turnOf(play, actor);

  startTurn(turn);

  if (!actor.alive) return false;

  const stunned = actor.stunned;
  const lost = stunned || actor.cursed;
  const reduction = stunned ? stunReduction(actor) : 0;

  if (stunned) actor.stunned = false;
  else actor.cursed = false;

  if (lost) {
    turn.record?.({
      kind: "lostTurn",
      actor: actor.index,
      stunReduction: Math.round(100 * reduction),
    });
  }

  closeTurn(actor, lost ? 1 - reduction : act(turn));

  return true;
};

const playMoves = (play: Play, limit: number, starter: number) => {
  let moves = 0;

  while (moves < limit && isContested(play.states)) {
    const actor = nextActor(play.states, starter);

    if (actor === null) break;

    if (playTurn(play, actor)) moves += 1;
  }

  return moves;
};

const HIT_SAMPLES = 3;

const SEED_RANGE = 2 ** 32;

const enemyHealth = (states: readonly FighterState[], team: number) =>
  states.reduce(
    (total, state) => (state.team === team ? total : total + state.hp),
    0,
  );

const damageOf = (turn: Turn, step: TacticStep, seed: number) => {
  const states = turn.states.map(cloneFighterState);

  const play = playOf(states, {
    targeting: turn.targeting,
    luck: streamLuck(seed),
    openTurn: undefined,
    inspect: false,
  });

  const actor = states[turn.actor.index];

  if (!actor) return 0;

  const before = enemyHealth(states, actor.team);

  perform(turnOf(play, actor), stepPlan(actor, step));

  return before - enemyHealth(states, actor.team);
};

const hardestHit =
  (turn: Turn) =>
  (steps: readonly TacticStep[]): TacticStep | null => {
    if (steps.length < 2) return steps[0] ?? null;

    const seeds = Array.from({ length: HIT_SAMPLES }, (_, sample) =>
      Math.floor(turn.rolls.turn("lookahead", sample) * SEED_RANGE),
    );

    return steps.reduce<{ step: TacticStep | null; damage: number }>(
      (best, step) => {
        const damage =
          seeds.reduce((total, seed) => total + damageOf(turn, step, seed), 0) *
          strikeWeight(turn.actor, step);

        return damage > best.damage ? { step, damage } : best;
      },
      { step: null, damage: -Infinity },
    ).step;
  };

export const fightOnce = (
  setup: FightSetup,
  seed: number,
  record?: FightRecorder,
  inspect = false,
): FightResult => {
  const states = createFightStates(setup);

  let turns = 0;

  const openTurn =
    record &&
    (() => {
      const number = turns;

      turns += 1;

      return (event: FightEvent) => record(event, states, number);
    });

  const luck = fightLuck(seed);

  const starter =
    setup.starter === "random"
      ? Math.floor(luck.once("starter", 0) * setup.teams.length)
      : (setup.starter ?? 0);

  const moves = playMoves(
    playOf(states, {
      targeting: setup.targeting ?? "lowestLevel",
      luck,
      openTurn,
      inspect,
    }),
    MOVES_PER_PLAYER * states.length,
    starter,
  );

  const survivor = isContested(states)
    ? undefined
    : states.find((state) => state.alive);

  return {
    winner: survivor?.team ?? null,
    moves,
    fighters: states.map((state) => ({
      name: state.combatant.name,
      team: state.team,
      alive: state.alive,
      hpLeft: state.hp,
      moves: state.moves,
      damageDealt: state.damageDealt,
      healed: state.healed,
      skillUses: state.skillUses,
      ruleUses: state.ruleUses,
    })),
  };
};
