import { currentArmor } from "./fight-defence";
import { alternatives, projectedEnemy } from "./fight-lookahead";
import { reviewDecision, type PracticeReview } from "./fight-lessons";
import {
  observedOpponent,
  observeAction,
  observeRegeneration,
  opponentModel,
} from "./fight-opponent-model";
import type {
  FightEvent,
  FightRecorder,
  FightResult,
  FightSetup,
  Targeting,
} from "./fight-events";
import {
  addBuff,
  stepPlan,
  takeAction,
  tickCooldowns,
  type ActionPlan,
  type TacticStep,
} from "./fight-skills";
import {
  decisionSeed,
  fightLuck,
  type FightLuck,
  streamLuck,
} from "./fight-random";
import { attackTime } from "./fight-attack-speed";
import {
  strikeWeight,
  matchingRule,
  situationalStep,
  type TacticView,
  type AiReason,
} from "./fight-tactics";
import {
  healthShare,
  cloneFighterState,
  createState,
  withAllyHealth,
  type FighterState,
} from "./fight-state";
import {
  type EventSink,
  pickTarget,
  endTurn,
  stunReduction,
  type Turn,
  startTurn,
  reachOf,
  perform,
} from "./fight-turn-actions";

const MOVES_PER_PLAYER = 75;

const isContested = (states: readonly FighterState[]) => {
  const team = states.find((state) => state.alive)?.team;

  return states.some((state) => state.alive && state.team !== team);
};

const nextTurnTime = (state: FighterState) =>
  attackTime(state) * (state.stunned ? 1 - stunReduction(state) : 1);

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

const decide = (
  turn: Turn,
  view: TacticView,
  review?: PracticeReview,
): TacticStep | null => {
  if (turn.actor.combatant.tactics.fallback !== "ai") return null;

  let step = situationalStep(
    view,
    hardestHit(turn),
    turn.inspect
      ? (reason) => {
          turn.aiReason = reason;
          turn.observation = observedOpponent(view.actor, view.enemy);
        }
      : undefined,
  );

  if (
    step &&
    turn.actor.opponentModel &&
    turn.actor.combatant.tactics.policy?.planAhead
  ) {
    const planned = lookAhead(turn, view, step);

    if (planned !== step) {
      step = planned;

      if (turn.inspect) turn.aiReason = "lookahead";
    }
  }

  const selected =
    step && (review || turn.actor.combatant.tactics.policy?.lesson)
      ? reviewDecision(view, step, review)
      : step;

  if (selected !== step && turn.inspect) turn.aiReason = "lesson";

  return selected;
};

export type DecisionObserver = (
  view: TacticView,
  plan: ActionPlan | "step",
  rule: number | undefined,
  reason: AiReason | undefined,
  starter: number,
  masteryCursor: number,
) => void;

const act = (turn: Turn, play: Play) => {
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

  const masteryCursor = turn.actor.masteryCursor;
  const selected = rule?.step ?? decide(turn, view, play.review);

  const plan =
    selected === null
      ? takeAction(turn.actor, reach)
      : stepPlan(turn.actor, selected);

  play.observe?.(
    view,
    plan,
    rule?.source,
    turn.aiReason,
    play.starter ?? 0,
    masteryCursor,
  );

  return executePlan(turn, plan, view.enemy);
};

const executePlan = (
  turn: Turn,
  plan: ActionPlan | "step",
  target: FighterState | null,
) => {
  turn.actor.damageSinceDecision = 0;

  if (!target || (!target.opponentModel && !turn.actor.opponentModel))
    return perform(turn, plan);

  const priorDamage = target.damageSinceDecision;
  const priorShare = Math.round(healthShare(target));
  const factor = perform(turn, plan);

  observeAction(
    turn.actor,
    target,
    plan === "step" ? undefined : (plan.skill ?? undefined),
    priorDamage,
    priorShare,
  );

  return factor;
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

    if (states.length === 2 && state.combatant.tactics.aiDepth === "deep")
      state.opponentModel = opponentModel(
        state.combatant.tactics.policy?.estimate,
      );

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
  readonly starter?: number;
  readonly observe?: DecisionObserver;
  readonly review?: PracticeReview;
  readonly states: readonly FighterState[];
  readonly alliesOf: readonly (readonly FighterState[])[];
  readonly enemiesOf: readonly (readonly FighterState[])[];
  readonly targeting: Targeting;
  luck: FightLuck;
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

  const review = play.review;

  if (
    review?.branch &&
    actor.index === review.seat &&
    actor.moves === review.branch.move
  ) {
    play.luck = fightLuck(review.branch.seed);
    turn.luck = play.luck;
    turn.rolls = play.luck.turn(actor.index, false);
  }

  finishAction(turn, lost ? 1 - reduction : act(turn, play));

  return true;
};

const finishAction = (turn: Turn, factor: number) => {
  closeTurn(turn.actor, factor);

  if (turn.enemies[0]?.opponentModel)
    observeRegeneration(turn.enemies[0].opponentModel);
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

const survivorOf = (states: readonly FighterState[]) =>
  isContested(states) ? undefined : states.find((state) => state.alive);

export const continuationState = (original: FighterState) => {
  const state = cloneFighterState(original);
  const model = original.opponentModel;

  if (model) state.opponentModel = { ...model, casts: new Map(model.casts) };

  return state;
};

export const finishDuelWith = (
  actor: FighterState,
  enemy: FighterState,
  starter: number,
  step: TacticStep,
  seed: number,
) => {
  const mine = continuationState(actor);
  const rival = continuationState(enemy);
  const states = mine.index === 0 ? [mine, rival] : [rival, mine];

  const play = playOf(states, {
    targeting: "lowestLevel",
    luck: fightLuck(seed),
    openTurn: undefined,
    inspect: false,
  });

  const turn = turnOf(play, mine);
  const factor = executePlan(turn, stepPlan(mine, step), rival);

  const damage = Math.max(0, enemy.hp - rival.hp);

  const armorLost = Math.max(0, currentArmor(enemy) - currentArmor(rival));

  const healing = mine.healed - actor.healed;

  finishAction(turn, factor);
  const remaining = MOVES_PER_PLAYER * states.length - mine.moves - rival.moves;
  const played = playMoves(play, Math.min(4, remaining), starter);

  const ownAfter = healthShare(mine);
  const enemyAfter = healthShare(rival);

  playMoves(play, remaining - played, starter);

  return {
    damage,
    armorLost,
    healing,
    ownAfter,
    enemyAfter,
    winner: survivorOf(states)?.team,
  };
};

const lookAhead = (
  turn: Turn,
  view: TacticView,
  chosen: TacticStep,
): TacticStep => {
  const choices = alternatives(view, chosen);

  if (!choices || !view.enemy) return chosen;
  const rival = projectedEnemy(turn.actor, view.enemy);

  if (!rival) return chosen;

  const trial = (step: TacticStep, sample: number) => {
    const actor = cloneFighterState(turn.actor);
    actor.damageSinceDecision = 0;
    const target = cloneFighterState(rival);
    target.clock =
      actor.clock +
      nextTurnTime(actor) -
      (nextTurnTime(target) * (sample + 0.5)) / 3;
    const states = actor.index === 0 ? [actor, target] : [target, actor];

    const play = playOf(states, {
      targeting: turn.targeting,
      luck: fightLuck(decisionSeed(actor.moves, 100 + sample)),
      openTurn: undefined,
      inspect: false,
    });

    const factor = perform(turnOf(play, actor), stepPlan(actor, step));
    closeTurn(actor, factor);
    playMoves(play, 4, actor.team);

    if (!actor.alive) return -1;

    if (!target.alive) return 1;

    return (healthShare(actor) - healthShare(target)) / 400;
  };

  let best = chosen;
  let lead = -Infinity;

  for (const step of choices) {
    const value = trial(step, 0) + trial(step, 1) + trial(step, 2);

    if (value > lead + 1.4) {
      lead = value;
      best = step;
    }
  }

  return best;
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
  const model = turn.actor.opponentModel;

  const estimate =
    model?.estimate ?? turn.actor.combatant.tactics.policy?.estimate;

  if (estimate) {
    for (const target of states) {
      if (target.team === turn.actor.team) continue;

      target.hp = Math.round((target.hp * estimate.hp) / target.combatant.hp);
      target.absorbLeft = model?.absorb ?? estimate.absorb;
      target.absorbMagicLeft = model?.absorbMagic ?? estimate.absorbMagic;

      if (model) target.armorLost = model.armorLost;

      target.combatant = estimate;
    }
  }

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
  (
    steps: readonly TacticStep[],
    goal: "weighted" | "damage" = "weighted",
  ): TacticStep | null => {
    if (steps.length < 2) return steps[0] ?? null;

    const seeds = Array.from({ length: HIT_SAMPLES }, (_, sample) =>
      turn.actor.combatant.tactics.aiDepth === "deep" &&
      (turn.actor.moves === 0 ||
        !turn.actor.combatant.tactics.policy?.fastStrikes)
        ? decisionSeed(turn.actor.moves, sample)
        : Math.floor(turn.rolls.turn("lookahead", sample) * SEED_RANGE),
    );

    return steps.reduce<{ step: TacticStep | null; damage: number }>(
      (best, step) => {
        const damage =
          seeds.reduce((total, seed) => total + damageOf(turn, step, seed), 0) *
          (goal === "damage" ? 1 : strikeWeight(turn.actor, step));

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
  review?: PracticeReview,
  observe?: DecisionObserver,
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
      starter,
      observe,
      review,
    }),
    MOVES_PER_PLAYER * states.length,
    starter,
  );

  const survivor = survivorOf(states);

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
