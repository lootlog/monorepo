import type { OpponentStyle } from "./fight-styles";
import { armorReduced, armorBuff, shieldBuff, puncture } from "./fight-defence";
import type { ActiveSkill, SkillTerms } from "./fight-skills";
import type { CastOutcome } from "./fight-cast";
import type { Strike } from "./fight-strike";
import {
  healthShare,
  isImmune,
  type Combatant,
  type FighterState,
} from "./fight-state";

type CastHistory = {
  name: string;
  terms?: SkillTerms;
  last: number;
  interval: number;
  damage: number;
};

export type OpponentModel = {
  style?: OpponentStyle;
  lastStyle?: OpponentStyle;
  olderStyle?: OpponentStyle;
  castStyle?: OpponentStyle;
  prior?: Combatant;
  absorb: number;
  absorbMagic: number;
  energy: number;
  mana: number;
  casts: Map<number, CastHistory>;
  hitShare: number;
  hitCount: number;
  pressure: number;
  estimate?: Combatant;
  armorLost: number;
  protection: number;
  broken: boolean;
};

export const opponentModel = (prior?: Combatant): OpponentModel => ({
  prior,
  absorb: prior?.absorb ?? 0,
  absorbMagic: prior?.absorbMagic ?? 0,
  energy: prior?.energy ?? 0,
  mana: prior?.mana ?? 0,
  casts: new Map(),
  hitShare: 0,
  hitCount: 0,
  pressure: 0,
  armorLost: 0,
  protection: 0,
  broken: false,
});

const adjust = (model: OpponentModel, mana: number, energy: number) => {
  const { prior } = model;

  if (mana)
    model.mana = prior
      ? Math.max(0, Math.min(prior.mana, model.mana + mana))
      : model.mana + mana;

  if (energy)
    model.energy = prior
      ? Math.max(0, Math.min(prior.energy, model.energy + energy))
      : model.energy + energy;
};

export const observeRegeneration = (model: OpponentModel, gained?: number) =>
  adjust(
    model,
    gained === undefined ? (model.prior?.passives.manaGain ?? 0) : 0,
    gained ?? model.prior?.energyGain ?? 0,
  );

export const observeCast = (
  caster: FighterState,
  rival: FighterState,
  terms: SkillTerms | undefined,
  outcome: CastOutcome,
) => {
  const observer = rival.opponentModel;

  if (observer) {
    if (
      outcome.manaDestroyed.amount ||
      outcome.energyDestroyed.amount ||
      outcome.manaStolen
    )
      observer.castStyle = "control";
    else if (outcome.healed || outcome.bandaged || outcome.armorBonus)
      observer.castStyle = "defensive";
    else if (outcome.energyRestored || outcome.manaRestored)
      observer.castStyle = "conserve";

    if (terms)
      observer[terms.resource] = observer.prior
        ? Math.max(0, observer[terms.resource] - terms.cost)
        : observer[terms.resource] - terms.cost;

    adjust(
      observer,
      outcome.manaRestored + outcome.manaStolen,
      outcome.energyRestored,
    );
  }

  if (caster.opponentModel)
    adjust(
      caster.opponentModel,
      -outcome.manaDestroyed.amount - outcome.manaStolen,
      -outcome.energyDestroyed.amount,
    );
};

const styleSignal = (
  model: OpponentModel,
  actor: FighterState,
  target: FighterState,
  cast: boolean,
  damage: number,
): OpponentStyle | undefined => {
  if (target.stunned) return "control";

  if (model.castStyle) return model.castStyle;

  if (damage > 0) {
    if (cast) return "aggressive";

    if (model.casts.size > 0) return "conserve";
  }

  if (cast && isImmune(actor)) return "defensive";
};

const observeStyle = (
  model: OpponentModel,
  evidence: OpponentStyle | undefined,
) => {
  model.castStyle = undefined;

  if (!evidence) return;
  model.style =
    evidence === model.lastStyle || evidence === model.olderStyle
      ? evidence
      : model.lastStyle === model.olderStyle
        ? model.lastStyle
        : undefined;
  model.olderStyle = model.lastStyle;
  model.lastStyle = evidence;
};

export const observeAction = (
  actor: FighterState,
  target: FighterState,
  skill: Pick<ActiveSkill, "id" | "name" | "publicEstimate"> | undefined,
  priorDamage: number,
  priorShare: number,
) => {
  const defender = target.opponentModel;
  const attacker = actor.opponentModel;
  const damage = target.damageSinceDecision - priorDamage;

  if (defender) {
    observeStyle(
      defender,
      styleSignal(defender, actor, target, skill !== undefined, damage),
    );
    defender.pressure = 0.7 * defender.pressure + 0.3 * damage;

    if (skill !== undefined) {
      const previous = defender.casts.get(skill.id);

      defender.casts.set(skill.id, {
        name: skill.name,
        terms: skill.publicEstimate,
        last: actor.moves,
        interval: previous ? actor.moves - previous.last : 0,
        damage: previous ? (previous.damage + damage) / 2 : damage,
      });
    }
  }

  if (!attacker || damage <= 0) return;

  const progress = priorShare - Math.round(healthShare(target));

  if (progress <= 0) return;

  attacker.hitCount += 1;
  attacker.hitShare +=
    (progress - attacker.hitShare) / Math.min(attacker.hitCount, 4);
};

export const waitFor = (cast: CastHistory, moves: number) => {
  const interval =
    cast.interval || (cast.terms?.cooldown ? cast.terms.cooldown + 1 : 0);

  return interval ? cast.last + interval - moves : undefined;
};

const affordable = (model: OpponentModel, { terms }: CastHistory) =>
  !terms || !model.prior || model[terms.resource] >= terms.cost;

export const expectedThreat = (
  actor: FighterState,
  enemy: FighterState | null,
) => {
  const model = actor.opponentModel;

  if (!model || !enemy) return actor.damageSinceDecision;

  let threat = Math.max(actor.damageSinceDecision, model.pressure);

  for (const cast of model.casts.values()) {
    if (waitFor(cast, enemy.moves) === 0 && affordable(model, cast))
      threat = Math.max(threat, cast.damage);
  }

  return threat;
};

export const closingDuel = (actor: FighterState, enemy: FighterState) => {
  const model = actor.opponentModel;

  if (!model || model.hitCount < 2) return false;

  return (
    healthShare(enemy) <= model.hitShare * 5 || actor.hp <= model.pressure * 4
  );
};

export const withinReach = (actor: FighterState, enemy: FighterState) => {
  const model = actor.opponentModel;

  return model && model.hitCount >= 2 && healthShare(enemy) <= model.hitShare;
};

const distortedHit = (hit: Strike, target: FighterState) =>
  hit.blocked ||
  hit.pierced ||
  hit.absorbed ||
  hit.critred ||
  hit.facade ||
  armorBuff(target) ||
  shieldBuff(target);

export const observeStrike = (
  actor: FighterState,
  target: FighterState,
  hit: Strike,
) => {
  const model = actor.opponentModel;
  const prior = actor.combatant.tactics.policy?.estimate;

  const observer = target.opponentModel;

  if (observer) {
    if (hit.triggers.energyBack) adjust(observer, 0, hit.triggers.energyBack);
    observer.absorb += hit.absorbRenewed;
    observer.absorbMagic += hit.absorbMagicRenewed;
  }

  if (!model) return;

  model.absorb = Math.max(
    0,
    model.absorb -
      hit.absorbed -
      hit.absorbDestroyed -
      hit.absorbShareDestroyed.absorb,
  );
  model.absorbMagic = Math.max(
    0,
    model.absorbMagic -
      hit.absorbedMagic -
      hit.absorbDestroyed -
      hit.absorbShareDestroyed.absorbMagic,
  );

  if (hit.manaDrained.amount || hit.energyDrained.amount || hit.energyBurned)
    adjust(
      model,
      -hit.manaDrained.amount,
      -hit.energyDrained.amount - hit.energyBurned,
    );

  if (hit.armorDestructionReduction)
    model.protection = hit.armorDestructionReduction;

  model.armorLost += hit.armorDestroyed * (1 - model.protection / 100);
  model.broken ||= hit.armorBroken;

  if (!prior) return;

  const power = hit.strength.physical;
  const taken = hit.damage.physical;
  const factor = 1 - puncture(actor);

  if (
    model.broken ||
    taken <= 0 ||
    !power ||
    factor <= 0 ||
    distortedHit(hit, target)
  )
    return;

  let low = 0;
  let high = power * 2;

  for (let i = 0; i < 12; i += 1) {
    const mid = (low + high) / 2;

    if (armorReduced(power, mid) > taken) low = mid;
    else high = mid;
  }

  const armor = Math.round(low / factor + model.armorLost);

  if (model.estimate?.armor !== armor) model.estimate = { ...prior, armor };
};

export const observedOpponent = (
  actor: FighterState,
  enemy: FighterState | null,
) => {
  const model = actor.opponentModel;

  if (!model || !enemy) return;

  return {
    style: model.style,
    mana: Math.round(model.mana),
    energy: Math.round(model.energy),
    hasPrior: Boolean(model.prior),
    casts: Array.from(model.casts, ([id, cast]) => ({
      id,
      name: cast.name,
      wait: Math.max(0, waitFor(cast, enemy.moves) ?? 0),
      funded: affordable(model, cast),
    })),
    armor: model.estimate?.armor,
    broken: model.broken,
    hitShare: model.hitCount >= 2 ? Math.round(model.hitShare) : undefined,
    threat: Math.round(expectedThreat(actor, enemy)),
  };
};

export type ObservedOpponent = ReturnType<typeof observedOpponent>;
