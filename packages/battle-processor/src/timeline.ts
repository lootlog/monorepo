import {
  ACTOR_DAMAGE_TAKEN,
  getActionCategory,
  readDamageKey,
  type BattleActionCategory,
} from "./action-keys.js";
import {
  parseActionValue,
  parseSignedActionValue,
  readLostTurnWarriorName,
  type ParsedMove,
} from "./battle-log.js";
import type { WarriorRoster } from "./warrior.js";

type BattleTimelineAction = {
  actionType: string;
  param: string;
  category: BattleActionCategory;
  actorId: string | null;
  targetId: string | null;
  value: number;
  handled: boolean;
};

export type BattleTimelineTurn = {
  turn: number;
  attackerId: string | null;
  defenderId: string | null;
  attackerHpPercentage: number | null;
  defenderHpPercentage: number | null;
  hpByWarrior: Record<string, number>;
  teamHp: Record<string, number>;
  deltas: {
    damage: number;
    healing: number;
    mitigation: number;
  };
  actions: BattleTimelineAction[];
  flags: string[];
  labels: string[];
};

const HEALING_WITHOUT_AMOUNT = new Set([
  "afterheal",
  "healall_per",
  "heal_per",
  "heal_per-allies",
  "hp_per-allies",
  "antidote",
]);

const MITIGATION_FLAGS = new Map([
  ["-evade", "evade"],
  ["-parry", "parry"],
  ["-arrowblock", "arrowBlock"],
  ["-pierceb", "pierceBlock"],
  ["-blok", "block"],
  ["+oth_cover", "cover"],
  ["cover", "cover"],
]);

type RowAnalysis = {
  actions: BattleTimelineAction[];
  damage: number;
  healing: number;
  mitigation: number;
  flags: Set<string>;
  labels: Set<string>;
};

type ActionContext = {
  actionType: string;
  param: string;
  category: BattleActionCategory;
  value: number;
  actorId: string | null;
  targetId: string | null;
  hasTakenDamage: boolean;
};

const roundToHundredths = (value: number): number =>
  Math.round(value * 100) / 100;

export class TimelineRecorder {
  readonly turns: BattleTimelineTurn[] = [];
  private readonly hp = new Map<string, number>();

  constructor(private readonly roster: WarriorRoster) {
    for (const id of roster.byId.keys()) {
      this.hp.set(id, 100);
    }
  }

  recordMove(moveIndex: number, move: ParsedMove): void {
    const row = this.analyzeRow(move);

    for (const [id, hp] of [
      [move.attackerId, move.attackerHpPercentage],
      [move.defenderId, move.defenderHpPercentage],
    ] as const) {
      if (!id || hp === null) continue;

      if (hp <= 0 && (this.hp.get(id) ?? 100) > 0) {
        row.flags.add("kill");
        row.labels.add(`kill:${id}`);
      }

      this.hp.set(id, hp);
    }

    const hpByWarrior = Object.fromEntries(
      Array.from(this.roster.byId.keys(), (id) => [id, this.hp.get(id) ?? 100]),
    );

    const teamHp = this.calculateTeamHp();

    this.turns.push({
      turn: moveIndex + 1,
      attackerId: move.attackerId,
      defenderId: move.defenderId,
      attackerHpPercentage: move.attackerHpPercentage,
      defenderHpPercentage: move.defenderHpPercentage,
      hpByWarrior,
      teamHp,
      deltas: {
        damage: row.damage,
        healing: row.healing,
        mitigation: row.mitigation,
      },
      actions: row.actions,
      flags: Array.from(row.flags),
      labels: Array.from(row.labels),
    });
  }

  private analyzeRow(move: ParsedMove): RowAnalysis {
    const row: RowAnalysis = {
      actions: [],
      damage: 0,
      healing: 0,
      mitigation: 0,
      flags: new Set(),
      labels: new Set(),
    };

    const hasTakenDamage = move.actions.some(
      (action) => readDamageKey(action.actionType)?.side === "taken",
    );

    for (const { actionType, param } of move.actions) {
      const category = getActionCategory(actionType);
      const handled = category !== "unknown";
      const value = parseActionValue(param);

      row.actions.push({
        actionType,
        param,
        category,
        actorId: move.attackerId,
        targetId: move.defenderId,
        value,
        handled,
      });

      this.analyzeAction(row, {
        actionType,
        param,
        category,
        value,
        actorId: move.attackerId,
        targetId: move.defenderId,
        hasTakenDamage,
      });
    }

    return row;
  }

  private analyzeAction(row: RowAnalysis, context: ActionContext): void {
    switch (context.category) {
      case "damage":
        this.analyzeDamage(row, context);

        return;
      case "healing":
        this.analyzeHealing(row, context);

        return;
      case "mitigation":
        row.mitigation += context.value;
        row.flags.add(MITIGATION_FLAGS.get(context.actionType) ?? "mitigation");

        return;
      case "counter":
        row.flags.add("counter");

        return;
      case "absorb":
        this.analyzeAbsorb(row, context);

        return;
      case "control":
        row.flags.add(
          context.actionType.includes("freeze") ? "freeze" : "stun",
        );

        return;
      case "resource":
        row.flags.add("resource");

        return;
      case "combo":
        row.flags.add("combo");

        return;
      case "outcome":
        if (context.actionType === "+ph") {
          row.flags.add("ph");

          return;
        }

        if (context.actionType === "flee") {
          row.flags.add("flee");

          return;
        }

        break;
      case "system":
        if (
          context.actionType === "txt" &&
          readLostTurnWarriorName(context.param)
        ) {
          row.flags.add("stun");
        }

        break;
      default:
        break;
    }

    if (context.category !== "unknown") row.labels.add(context.actionType);
  }

  private analyzeDamage(row: RowAnalysis, context: ActionContext): void {
    const { actionType, value } = context;
    const damageKey = readDamageKey(actionType);

    if (damageKey?.side === "dealt") {
      if (!context.hasTakenDamage) {
        row.damage += value;
      }

      row.flags.add("damage");

      return;
    }

    if (damageKey?.side === "taken") {
      row.damage += value;
      row.flags.add("damage");

      return;
    }

    if (ACTOR_DAMAGE_TAKEN.has(actionType)) {
      row.damage += value;
      row.flags.add("effectDamage");

      return;
    }

    if (actionType === "+oth_dmg") {
      row.damage += value;
      row.flags.add("damage");
    }
  }

  private analyzeHealing(row: RowAnalysis, context: ActionContext): void {
    const { actionType, param } = context;
    row.flags.add("healing");

    if (HEALING_WITHOUT_AMOUNT.has(actionType)) return;

    const amount =
      actionType === "heal" ? parseSignedActionValue(param) : context.value;

    if (amount <= 0) return;

    row.healing += amount;
  }

  private analyzeAbsorb(row: RowAnalysis, context: ActionContext): void {
    if (context.actionType.startsWith("-")) row.mitigation += context.value;

    row.flags.add("absorb");
  }

  private calculateTeamHp(): Record<string, number> {
    const teamHp = new Map<number, { total: number; count: number }>();

    for (const [warriorId, warrior] of this.roster.byId) {
      const entry = teamHp.get(warrior.team) ?? { total: 0, count: 0 };
      entry.total += this.hp.get(warriorId) ?? 100;
      entry.count++;
      teamHp.set(warrior.team, entry);
    }

    return Object.fromEntries(
      Array.from(teamHp, ([team, entry]) => [
        String(team),
        entry.count > 0 ? roundToHundredths(entry.total / entry.count) : 0,
      ]),
    );
  }
}
