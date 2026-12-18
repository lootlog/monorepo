import {
  ACTOR_DAMAGE_TAKEN,
  readDamageKey,
  type DamageKey,
} from "./action-keys.js";
import {
  parseActionValue,
  parseNamedWarrior,
  parseSignedActionValue,
  readLostTurnWarriorName,
  readSurrenderedWarriorName,
  type ParsedMove,
} from "./battle-log.js";
import type { NumericWarriorStat, Warrior, WarriorRoster } from "./warrior.js";

type ActionContext = {
  attacker: Warrior;
  defender: Warrior | null;
  value: number;
  signedValue: number;
  param: string;
};

type ActionHandler = (context: ActionContext) => void;

const countAttacker =
  (stat: NumericWarriorStat): ActionHandler =>
  ({ attacker }) => {
    attacker[stat]++;
  };

const addToAttacker =
  (stat: NumericWarriorStat): ActionHandler =>
  ({ attacker, value }) => {
    attacker[stat] += value;
  };

const addToDefender =
  (stat: NumericWarriorStat): ActionHandler =>
  ({ defender, value }) => {
    if (defender) defender[stat] += value;
  };

const countDefender =
  (stat: NumericWarriorStat): ActionHandler =>
  ({ defender }) => {
    if (defender) defender[stat]++;
  };

const setOnDefender =
  (stat: NumericWarriorStat): ActionHandler =>
  ({ defender, value }) => {
    if (defender) defender[stat] = value;
  };

const missAttack: ActionHandler = ({ attacker, defender }) => {
  if (!defender) return;

  defender.evasions++;
  attacker.attacksEvaded++;
};

const blockAttack: ActionHandler = ({ attacker, defender, value }) => {
  if (!defender) return;

  defender.blocks++;
  defender.blockedDamage += value;
  attacker.attacksBlocked++;
};

const actorDamageTakenHandlers = Array.from(
  ACTOR_DAMAGE_TAKEN,
  ([actionType, stat]): [string, ActionHandler] => [
    actionType,
    ({ attacker, value }) => {
      if (stat) attacker[stat] += value;
      attacker.damageTaken += value;
    },
  ],
);

const ACTION_HANDLERS = new Map<string, ActionHandler>([
  ...actorDamageTakenHandlers,
  ["+rage", addToAttacker("rageDamageDealt")],
  [
    "+taken_dmg",
    ({ attacker, defender, value }) => {
      attacker.stigmaDamageDealt += value;

      if (defender) defender.stigmaDamageTaken += value;
    },
  ],
  ["+pierce", countAttacker("armorPierces")],
  ["+crit", countAttacker("criticalHits")],
  ["+fastarrow", countAttacker("fastArrows")],
  ["+injure", countDefender("injures")],
  ["+acdmg", addToAttacker("reducedArmor")],
  ["+critpierce", addToAttacker("reducedArmor")],
  ["+actdmg", addToAttacker("reducedPoisonResistance")],
  ["+resdmg", addToAttacker("magicResistanceDestroyed")],
  ["+resdmgf", addToAttacker("magicResistanceDestroyed")],
  ["+resdmgc", addToAttacker("magicResistanceDestroyed")],
  ["+resdmgl", addToAttacker("magicResistanceDestroyed")],
  [
    "heal",
    ({ attacker, signedValue }) => {
      if (signedValue > 0) attacker.passiveHealing += signedValue;
    },
  ],
  ["bandage", addToAttacker("activeHealing")],
  ["npc_heal", addToAttacker("activeHealing")],
  ["vamp", addToAttacker("activeHealing")],
  ["vamp_time", addToAttacker("activeHealing")],
  ["heal_target", addToDefender("activeHealing")],
  [
    "energy",
    ({ attacker, signedValue }) => {
      attacker.regeneratedEnergy -= signedValue;
    },
  ],
  [
    "en-regen",
    ({ attacker, signedValue }) => {
      attacker.regeneratedEnergy += signedValue;
    },
  ],
  [
    "+engback",
    ({ attacker, signedValue }) => {
      attacker.regeneratedEnergy += signedValue;
    },
  ],
  ["+energy", addToDefender("destroyedEnergy")],
  ["+endest", addToDefender("destroyedEnergy")],
  ["-endest", addToDefender("destroyedEnergy")],
  ["+manadest", addToDefender("destroyedMana")],
  ["-manadest", addToDefender("destroyedMana")],
  [
    "mana",
    ({ attacker, signedValue }) => {
      attacker.regeneratedMana -= signedValue;
    },
  ],
  [
    "managain",
    ({ attacker, signedValue }) => {
      attacker.regeneratedMana += signedValue;
    },
  ],
  ["manatransfer", addToDefender("regeneratedMana")],
  [
    "stealmana",
    ({ attacker, defender, value }) => {
      if (!defender) return;

      defender.destroyedMana += value;
      attacker.regeneratedMana += value;
    },
  ],
  ["-evade", missAttack],
  ["-parry", missAttack],
  ["-arrowblock", missAttack],
  ["-blok", blockAttack],
  ["-contra", countDefender("counters")],
  ["+legbon_curse", countAttacker("legbonCurse")],
  ["+legbon_holytouch", countAttacker("legbonHolytouch")],
  ["legbon_holytouch_heal", addToAttacker("legbonHolytouchValue")],
  ["+legbon_verycrit", countAttacker("legbonVerycrit")],
  ["+legbon_anguish", countAttacker("legbonAnguish")],
  ["-legbon_cleanse", countDefender("legbonCleanse")],
  ["-legbon_glare", countDefender("legbonGlare")],
  ["-legbon_critred", setOnDefender("legbonCritredValue")],
  ["-legbon_facade", setOnDefender("legbonFacadeValue")],
  [
    "+legbon_puncture",
    ({ attacker, value }) => {
      attacker.legbonPunctureValue = value;
    },
  ],
]);

const TWO_FOLLOW_UP_SKILL_IDS = new Set([97, 239]);

const followUpAttacksOf = (skillId: number, isSelfCast: boolean): number => {
  if (isSelfCast) return 0;

  return TWO_FOLLOW_UP_SKILL_IDS.has(skillId) ? 2 : 1;
};

const MIN_HP_DROP_FOR_MAX_HP = 0.2;

type HpLoss = { damage: number; hpDrop: number };

const maxHpOf = ({ damage, hpDrop }: HpLoss): number => damage / (hpDrop / 100);

const appliedHealShare = (param: string): number => {
  const [share = 0, weakening = 0] = param
    .split(",")
    .map((part) => Number.parseFloat(part) || 0);

  return Math.max(0, share * (1 - weakening / 100));
};

const estimateMaxHp = (losses: readonly HpLoss[]): number => {
  const totalHpDrop = losses.reduce((total, loss) => total + loss.hpDrop, 0);

  if (totalHpDrop < MIN_HP_DROP_FOR_MAX_HP) return 0;

  let hpDropBelow = 0;

  const fromLowest = [...losses].sort(
    (left, right) => maxHpOf(left) - maxHpOf(right),
  );

  for (const loss of fromLowest) {
    hpDropBelow += loss.hpDrop;

    if (hpDropBelow >= totalHpDrop / 2) return Math.round(maxHpOf(loss));
  }

  return 0;
};

export class CombatTotals {
  readonly lastHp = new Map<string, number>();
  winner = "";
  loser = "";
  hasFlee = false;
  private lastAttackerId: string | null = null;
  private remainingFollowUpAttacks = 0;
  private counteringId: string | null = null;
  private readonly hpLosses = new Map<string, HpLoss[]>();
  private readonly namedHpIds = new Set<string>();
  private readonly reportedHpIds = new Set<string>();
  private readonly groupHealShares = new Map<string, number>();
  private readonly soleOpponents = new Map<string, Warrior>();

  constructor(
    private readonly roster: WarriorRoster,
    private readonly characterId: string,
  ) {
    for (const id of roster.byId.keys()) this.lastHp.set(id, 100);

    const [first, second, ...others] = roster.byId;

    if (first && second && others.length === 0) {
      const [firstId, firstWarrior] = first;
      const [secondId, secondWarrior] = second;

      if (firstWarrior.team !== secondWarrior.team) {
        this.soleOpponents.set(firstId, secondWarrior);
        this.soleOpponents.set(secondId, firstWarrior);
      }
    }
  }

  applyEstimates(): void {
    for (const [warriorId, losses] of this.hpLosses) {
      const warrior = this.roster.get(warriorId);

      if (warrior) warrior.maxHp = estimateMaxHp(losses);
    }

    for (const [warriorId, hpShare] of this.groupHealShares) {
      const warrior = this.roster.get(warriorId);

      if (warrior) {
        warrior.estimatedGroupHealing = Math.round(
          (hpShare / 100) * warrior.maxHp,
        );
      }
    }
  }

  recordMove(move: ParsedMove): void {
    if (move.actions.length > 0) {
      this.recordTurn(move);
      this.recordActions(move);
    }

    this.recordHp(move);
  }

  private recordTurn(move: ParsedMove): void {
    const attacker = this.roster.get(move.attackerId);

    const has = (type: string) =>
      move.actions.some((action) => action.actionType === type);

    const isCounter =
      move.attackerId !== null && move.attackerId === this.counteringId;

    if (has("step")) {
      if (attacker) {
        attacker.steps++;

        if (!isCounter) attacker.turns++;
      }

      this.startAction(move.attackerId, 0, null);

      return;
    }

    const tspell = move.actions.find((a) => a.actionType === "tspell");

    if (tspell) {
      if (attacker && move.defenderId) {
        attacker.turns++;
        attacker.spellsUsed++;
        const spellName = tspell.param || "unknown";
        attacker.spellsUsedMap[spellName] =
          (attacker.spellsUsedMap[spellName] ?? 0) + 1;
      }

      const skillIdParam =
        move.actions.find((a) => a.actionType === "skillId")?.param ??
        tspell.param;

      const skillId = skillIdParam ? Number.parseInt(skillIdParam, 10) : 0;

      this.startAction(
        move.attackerId,
        followUpAttacksOf(skillId, move.attackerId === move.defenderId),
        null,
      );

      return;
    }

    if (!move.defenderId) {
      this.recordTurnStart(move.attackerId);

      return;
    }

    const counteredBy = has("-contra") ? move.defenderId : null;

    if (isCounter) {
      this.counteringId = counteredBy;

      return;
    }

    if (
      this.remainingFollowUpAttacks > 0 &&
      move.attackerId === this.lastAttackerId
    ) {
      this.startAction(
        move.attackerId,
        this.remainingFollowUpAttacks - 1,
        counteredBy,
      );

      return;
    }

    if (attacker) {
      attacker.turns++;
      attacker.normalAttacks++;
    }

    this.startAction(move.attackerId, 0, counteredBy);
  }

  private startAction(
    attackerId: string | null,
    followUpAttacks: number,
    counteredBy: string | null,
  ): void {
    this.lastAttackerId = attackerId;
    this.remainingFollowUpAttacks = followUpAttacks;
    this.counteringId = counteredBy;
  }

  private recordTurnStart(warriorId: string | null): void {
    if (warriorId === null) return;

    if (warriorId === this.lastAttackerId) this.remainingFollowUpAttacks = 0;

    if (warriorId !== this.counteringId) this.counteringId = null;
  }

  private recordActions(move: ParsedMove): void {
    const attacker = this.roster.get(move.attackerId);
    const defender = this.roster.get(move.defenderId);
    const hasSpell = move.actions.some((a) => a.actionType === "tspell");
    let defenderTakenDamage = 0;
    let isAttack = false;

    for (const { actionType, param } of move.actions) {
      if (this.recordBattleAction(actionType, param) || !attacker) continue;

      const value = parseActionValue(param);
      const damageKey = readDamageKey(actionType);

      if (damageKey) {
        isAttack = true;
        defenderTakenDamage += this.recordAttackDamage(
          attacker,
          defender,
          damageKey,
          value,
        );
        continue;
      }

      if (actionType === "+oth_dmg") {
        this.recordOtherDamage(attacker, defender, param, value, hasSpell);
        continue;
      }

      if (actionType === "flee") {
        attacker.fled = true;
        this.hasFlee = true;
        continue;
      }

      if (actionType === "legbon_lastheal") {
        this.recordLastHeal(attacker, defender, param, value);
        continue;
      }

      if (actionType === "healall_per") {
        this.recordGroupHeal(attacker, appliedHealShare(param));
        continue;
      }

      if (ACTOR_DAMAGE_TAKEN.has(actionType)) {
        const dealer = this.soleOpponents.get(move.attackerId ?? "");

        if (dealer) dealer.periodicDamageDealt += value;
      }

      ACTION_HANDLERS.get(actionType)?.({
        attacker,
        defender,
        value,
        signedValue: parseSignedActionValue(param),
        param,
      });
    }

    if (isAttack && attacker && defender && attacker !== defender) {
      attacker.attacks++;
      defender.attacksReceived++;
    }

    if (move.defenderId && defenderTakenDamage > 0) {
      this.recordHpLoss(
        move.defenderId,
        defenderTakenDamage,
        move.defenderHpPercentage,
      );
    }
  }

  private recordBattleAction(actionType: string, param: string): boolean {
    if (actionType === "winner") {
      this.winner = param;

      return true;
    }

    if (actionType === "loser") {
      this.loser = param;

      return true;
    }

    if (actionType === "+ph") {
      const warrior = this.roster.get(this.characterId);

      if (warrior) warrior.ph = +param;

      return true;
    }

    if (actionType === "txt") {
      this.recordText(param);

      return true;
    }

    return false;
  }

  private recordAttackDamage(
    attacker: Warrior,
    defender: Warrior | null,
    damageKey: DamageKey,
    value: number,
  ): number {
    if (damageKey.side === "dealt") {
      attacker.damageDealt += value;

      if (damageKey.stat) attacker[damageKey.stat] += value;

      return 0;
    }

    attacker.damageDealtAfterDefensive += value;

    if (damageKey.unavoidable) {
      attacker.damageDealt += value;
      attacker.trueDamageDealt += value;
    }

    if (!defender) return 0;

    defender.damageTaken += value;

    if (!damageKey.unavoidable) defender.flatDamageTaken += value;

    if (damageKey.stat) defender[damageKey.stat] += value;

    return value;
  }

  private recordText(param: string): void {
    const lostTurnName = readLostTurnWarriorName(param);

    if (lostTurnName) {
      this.recordLostTurn(this.roster.findIdByName(lostTurnName));

      return;
    }

    const surrenderedName = readSurrenderedWarriorName(param);

    const surrendered = surrenderedName
      ? this.roster.findByName(surrenderedName)
      : null;

    if (surrendered) surrendered.surrendered = true;
  }

  private recordLostTurn(warriorId: string | null): void {
    const warrior = this.roster.get(warriorId);

    if (!warrior) return;

    if (warriorId === this.counteringId) {
      this.counteringId = null;

      return;
    }

    const lostRestOfTurn =
      warriorId === this.lastAttackerId && this.remainingFollowUpAttacks > 0;

    this.remainingFollowUpAttacks = 0;
    warrior.turnsLost++;

    if (!lostRestOfTurn) warrior.turns++;
  }

  private recordOtherDamage(
    attacker: Warrior,
    defender: Warrior | null,
    param: string,
    damage: number,
    hasSpell: boolean,
  ): void {
    const named = parseNamedWarrior(param, 2);
    const targetId = named ? this.roster.findIdByName(named.name) : null;
    const target = this.roster.get(targetId);

    if (!named || !targetId || !target) {
      this.recordUnnamedOtherDamage(attacker, defender, damage, hasSpell);

      return;
    }

    target.damageTaken += damage;

    if (target.team === attacker.team) {
      target.trueDamageTaken += damage;
      target.reflectedDamageTaken += damage;

      if (defender) defender.reflectedDamage += damage;
    } else if (hasSpell) {
      attacker.damageDealt += damage;
      attacker.damageDealtAfterDefensive += damage;
      attacker.trueDamageDealt += damage;
      target.trueDamageTaken += damage;
    } else {
      attacker.damageDealt += damage;
      attacker.damageDealtAfterDefensive += damage;
      target.flatDamageTaken += damage;
    }

    if (named.hpPercentage !== null) {
      this.recordHpLoss(targetId, damage, named.hpPercentage);
      this.setHp(targetId, named.hpPercentage);
      this.namedHpIds.add(targetId);

      if (named.hpPercentage <= 0) target.isDead = true;
    }
  }

  private recordUnnamedOtherDamage(
    attacker: Warrior,
    defender: Warrior | null,
    damage: number,
    hasSpell: boolean,
  ): void {
    if (hasSpell) {
      attacker.damageDealt += damage;
      attacker.damageDealtAfterDefensive += damage;
      attacker.trueDamageDealt += damage;

      if (defender) {
        defender.damageTaken += damage;
        defender.trueDamageTaken += damage;
      }

      return;
    }

    attacker.damageTaken += damage;
    attacker.trueDamageTaken += damage;
    attacker.reflectedDamageTaken += damage;

    if (defender) defender.reflectedDamage += damage;
  }

  private recordLastHeal(
    attacker: Warrior,
    defender: Warrior | null,
    param: string,
    value: number,
  ): void {
    const named = parseNamedWarrior(param, 1);

    const healed =
      (named ? this.roster.findByName(named.name) : null) ??
      defender ??
      attacker;

    healed.legbonLastheal++;
    healed.legbonLasthealValue += value;
  }

  private recordGroupHeal(caster: Warrior, hpShare: number): void {
    for (const [id, warrior] of this.roster.byId) {
      const hp = this.lastHp.get(id) ?? 0;

      if (warrior.team !== caster.team || warrior.isDead || hp <= 0) continue;

      const restored = Math.min(hpShare, 100 - hp);

      this.groupHealShares.set(
        id,
        (this.groupHealShares.get(id) ?? 0) + restored,
      );
      this.lastHp.set(id, hp + restored);
    }
  }

  private recordHp(move: ParsedMove): void {
    for (const [id, hp] of [
      [move.attackerId, move.attackerHpPercentage],
      [move.defenderId, move.defenderHpPercentage],
    ] as const) {
      if (!id || hp === null || this.namedHpIds.has(id)) continue;

      const warrior = this.roster.get(id);

      if (warrior && hp <= 0) warrior.isDead = true;

      this.setHp(id, hp);
    }

    this.namedHpIds.clear();
  }

  private setHp(warriorId: string, hp: number): void {
    this.lastHp.set(warriorId, hp);
    this.reportedHpIds.add(warriorId);
  }

  private recordHpLoss(
    warriorId: string,
    damageReceived: number,
    hpAfter: number | null,
  ): void {
    const warrior = this.roster.get(warriorId);

    if (!warrior || damageReceived <= 0 || hpAfter === null) return;

    const hpBefore = this.reportedHpIds.has(warriorId)
      ? this.lastHp.get(warriorId)
      : undefined;

    if (hpBefore === undefined) return;

    const hpDrop = hpBefore - hpAfter;

    if (hpDrop <= 0 || hpAfter <= 0) return;

    const losses = this.hpLosses.get(warriorId) ?? [];

    losses.push({ damage: damageReceived, hpDrop });
    this.hpLosses.set(warriorId, losses);
  }
}
