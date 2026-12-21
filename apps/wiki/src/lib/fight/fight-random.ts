export const seededRandom = (seed: number) => {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

export const fightSeed = (seed: number, run: number) =>
  (seed + Math.imul(run, 0x9e3779b9)) >>> 0;

export const textSeed = (text: string) => {
  let hash = 0x811c9dc5;

  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }

  return hash >>> 0;
};

export const randomSeed = () =>
  crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

const ROLL_KINDS = [
  "crit",
  "veryCrit",
  "offhandCrit",
  "offhandVeryCrit",
  "evade",
  "parry",
  "offhandParry",
  "arrowBlock",
  "holyTouch",
  "curse",
  "glare",
  "anguish",
  "block",
  "pierce",
  "pierceBlock",
  "physical",
  "fire",
  "frost",
  "offhand",
  "thirdAttack",
  "third",
  "wound",
  "offhandWound",
  "stun",
  "freeze",
  "energyDrain",
  "manaDrain",
  "injure",
  "critWound",
  "critSpeed",
  "critPoison",
  "distract",
  "cleanse",
  "reflect",
  "swing",
  "swingTarget",
  "swingDamage",
  "counter",
  "fastArrow",
  "target",
  "tauntTarget",
  "lookahead",
  "lastHeal",
  "starter",
] as const;

export type RollKind = (typeof ROLL_KINDS)[number];

export type Rolls = (kind: RollKind, nth?: number) => number;

export type TurnRolls = {
  readonly turn: Rolls;
  readonly strike: (index: number) => Rolls;
};

export type FightLuck = {
  readonly once: (kind: RollKind, fighter: number) => number;
  readonly turn: (fighter: number, forced: boolean) => TurnRolls;
};

export const streamLuck = (seed: number): FightLuck => {
  const random = seededRandom(seed);
  const rolls: Rolls = () => random();
  const turn: TurnRolls = { turn: rolls, strike: () => rolls };

  return { once: () => random(), turn: () => turn };
};

const UINT32_RANGE = 4294967296;

const GOLDEN_STEP = 0x9e3779b9;

const mixed = (value: number) => {
  let hash = value >>> 0;

  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);

  return (hash ^ (hash >>> 16)) >>> 0;
};

const derived = (base: number, index: number) =>
  mixed(base + Math.imul(index + 1, GOLDEN_STEP));

export const decisionSeed = (move: number, sample: number) =>
  derived(derived(0x64ca2b97, move), sample);

const KIND_KEYS = Object.fromEntries<number>(
  ROLL_KINDS.map((kind, index) => [kind, derived(0x51ed270b, index)]),
);

const rollsOf =
  (base: number): Rolls =>
  (kind, nth = 0) =>
    derived(base ^ (KIND_KEYS[kind] ?? 0), nth) / UINT32_RANGE;

const ONCE_SCOPE = 0;

const TURN_SCOPE = 1;

const FORCED_TURN_SCOPE = 2;

const SCOPES = 3;

export const fightLuck = (seed: number): FightLuck => {
  const fight = mixed(seed);
  const turns: number[] = [];

  const scoped = (fighter: number, scope: number, ordinal: number) =>
    derived(derived(fight, fighter), ordinal * SCOPES + scope);

  return {
    once: (kind, fighter) => rollsOf(scoped(fighter, ONCE_SCOPE, 0))(kind),
    turn: (fighter, forced) => {
      const counter = fighter * 2 + (forced ? 1 : 0);
      const ordinal = turns[counter] ?? 0;

      turns[counter] = ordinal + 1;

      const base = scoped(
        fighter,
        forced ? FORCED_TURN_SCOPE : TURN_SCOPE,
        ordinal,
      );

      return {
        turn: rollsOf(base),
        strike: (index) => rollsOf(derived(base, index)),
      };
    },
  };
};
