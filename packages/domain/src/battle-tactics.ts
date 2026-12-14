import { movedEntries, NORMAL_ATTACK, STEP_FORWARD } from "./battle-mastery.js";
import {
  PROFESSION_SHORTNAMES,
  type ProfessionShortname,
} from "./profession.js";

export const TACTIC_RULE_LIMIT = 12;

export const TACTIC_CONDITION_LIMIT = 8;

const THRESHOLD_KINDS = ["ownHp", "enemyHp"] as const;

const AT_LEAST_KINDS = ["combo", "mana", "energy"] as const;

const FLAG_KINDS = [
  "skillBuff",
  "skillDebuff",
  "enemyPoisoned",
  "ownDamageOverTime",
  "enemyInMelee",
  "enemyAbsorb",
] as const;

type TacticThresholdKind = (typeof THRESHOLD_KINDS)[number];

type TacticAtLeastKind = (typeof AT_LEAST_KINDS)[number];

export type TacticFlagKind = (typeof FLAG_KINDS)[number];

export type TacticCondition =
  | {
      readonly kind: TacticThresholdKind;
      readonly below: boolean;
      readonly percent: number;
    }
  | { readonly kind: TacticAtLeastKind; readonly atLeast: number }
  | { readonly kind: "ownTurn"; readonly atMost: number }
  | { readonly kind: TacticFlagKind; readonly active: boolean }
  | {
      readonly kind: "enemyProfession";
      readonly profession: ProfessionShortname;
    };

export type TacticConditionKind = TacticCondition["kind"];

export type TacticConditionGroup = readonly TacticCondition[];

export type TacticRule = {
  readonly action: number;
  readonly groups: readonly TacticConditionGroup[];
};

export type TacticFallback = "queue" | "ai";

export const BATTLE_MODES = ["ai", "queue", "rules"] as const;

export type BattleMode = (typeof BATTLE_MODES)[number];

export type BattleAi = {
  readonly learns: boolean;
  readonly healBelow: number;
  readonly restoreBelow: number;
  readonly finishAt: number | null;
  readonly idle: readonly number[];
};

const DEFAULT_BATTLE_AI: BattleAi = {
  learns: true,
  healBelow: 50,
  restoreBelow: 30,
  finishAt: null,
  idle: [],
};

export const BATTLE_AI_IDLE_LIMIT = 20;

export const BATTLE_AI_FINISH_LIMIT = 9;

export type BattleTactics = {
  readonly mode: BattleMode;
  readonly rules: readonly TacticRule[];
  readonly fallback: TacticFallback;
  readonly ai?: BattleAi;
};

export const battleAi = ({ ai }: Pick<BattleTactics, "ai">): BattleAi =>
  ai ?? DEFAULT_BATTLE_AI;

const isDefaultBattleAi = (ai: BattleAi) =>
  ai.learns === DEFAULT_BATTLE_AI.learns &&
  ai.healBelow === DEFAULT_BATTLE_AI.healBelow &&
  ai.restoreBelow === DEFAULT_BATTLE_AI.restoreBelow &&
  ai.finishAt === DEFAULT_BATTLE_AI.finishAt &&
  ai.idle.length === 0;

export const withBattleAi = (
  { mode, rules, fallback }: BattleTactics,
  ai: BattleAi | undefined,
): BattleTactics =>
  ai === undefined || isDefaultBattleAi(ai)
    ? { mode, rules, fallback }
    : { mode, rules, fallback, ai };

export const EMPTY_BATTLE_TACTICS: BattleTactics = {
  mode: "queue",
  rules: [],
  fallback: "queue",
};

const impliedBattleMode = ({
  rules,
  fallback,
}: Pick<BattleTactics, "rules" | "fallback">): BattleMode =>
  rules.length > 0 ? "rules" : fallback === "ai" ? "ai" : "queue";

export const tacticsOf = (
  rules: readonly TacticRule[],
  fallback: TacticFallback,
  mode: BattleMode = impliedBattleMode({ rules, fallback }),
  ai?: BattleAi,
): BattleTactics => withBattleAi({ mode, rules, fallback }, ai);

export const activeTacticRules = ({ mode, rules }: BattleTactics) =>
  mode === "rules" ? rules : [];

export const battleFallback = ({
  mode,
  fallback,
}: BattleTactics): TacticFallback => (mode === "rules" ? fallback : mode);

export const TACTIC_CONDITION_KINDS = [
  "ownHp",
  "enemyHp",
  "combo",
  "mana",
  "energy",
  "skillBuff",
  "skillDebuff",
  "enemyPoisoned",
  "ownDamageOverTime",
  "enemyInMelee",
  "enemyAbsorb",
  "ownTurn",
  "enemyProfession",
] as const satisfies readonly TacticConditionKind[];

export const defaultTacticCondition = (
  kind: TacticConditionKind,
): TacticCondition => {
  switch (kind) {
    case "ownHp":
    case "enemyHp":
      return { kind, below: true, percent: 50 };
    case "combo":
      return { kind, atLeast: 3 };
    case "mana":
    case "energy":
      return { kind, atLeast: 50 };
    case "ownTurn":
      return { kind, atMost: 1 };
    case "enemyProfession":
      return { kind, profession: "w" };
    default:
      return { kind, active: false };
  }
};

const THRESHOLD_CODES = { ownHp: "h", enemyHp: "e" } as const;

const AT_LEAST_CODES = { combo: "c", mana: "m", energy: "n" } as const;

const FLAG_CODES = {
  skillBuff: "b",
  skillDebuff: "d",
  enemyPoisoned: "p",
  ownDamageOverTime: "o",
  enemyInMelee: "r",
  enemyAbsorb: "a",
} as const;

const TURN_CODE = "t";

const PROFESSION_CODE = "f";

const RULE_PREFIX = "mc";

const AI_FALLBACK_PART = "mai";

const MODE_PARTS = { ai: "mta", queue: "mtq", rules: "mtr" } as const;

const AI_PART = /^mp([lm])h(\d{1,3})r(\d{1,3})(?:f(\d))?((?:i\d{1,5})*)$/;

const AI_IDLE_PART = /i(\d{1,5})/g;

const ACTION_CODES: ReadonlyMap<number, string> = new Map([
  [NORMAL_ATTACK, "a"],
  [STEP_FORWARD, "s"],
]);

const CODED_ACTIONS: ReadonlyMap<string, number> = new Map(
  [...ACTION_CODES].map(([action, code]) => [code, action]),
);

const RULE_PART = /^mc(a|s|\d{1,5})((?:[-.][a-z]{1,2}\d{0,4})*)$/;

const CONDITION_PART = /([-.])([a-z]{1,2}\d{0,4})/g;

const AND_MARK = "-";

const OR_MARK = ".";

const MAX_PERCENT = 100;

const MAX_AMOUNT = 9999;

const clampTo = (value: number, max: number) =>
  Math.min(max, Math.max(0, Math.round(value)));

const encodeCondition = (condition: TacticCondition) => {
  switch (condition.kind) {
    case "ownHp":
    case "enemyHp":
      return `${THRESHOLD_CODES[condition.kind]}${condition.below ? "l" : "g"}${condition.percent}`;
    case "combo":
    case "mana":
    case "energy":
      return `${AT_LEAST_CODES[condition.kind]}${condition.atLeast}`;
    case "ownTurn":
      return `${TURN_CODE}${condition.atMost}`;
    case "enemyProfession":
      return `${PROFESSION_CODE}${condition.profession}`;
    default:
      return `${FLAG_CODES[condition.kind]}${condition.active ? 1 : 0}`;
  }
};

const codedKind = <Kind extends string>(
  kinds: readonly Kind[],
  codes: Readonly<Record<Kind, string>>,
  code: string,
) => kinds.find((kind) => codes[kind] === code);

const decodeCondition = (code: string): TacticCondition | null => {
  const head = code.charAt(0);
  const rest = code.slice(1);

  const threshold = codedKind(THRESHOLD_KINDS, THRESHOLD_CODES, head);

  if (threshold) {
    const match = /^([lg])(\d{1,3})$/.exec(rest);

    return match
      ? {
          kind: threshold,
          below: match[1] === "l",
          percent: clampTo(Number(match[2]), MAX_PERCENT),
        }
      : null;
  }

  const atLeast = codedKind(AT_LEAST_KINDS, AT_LEAST_CODES, head);

  if (atLeast) {
    return /^\d{1,4}$/.test(rest)
      ? { kind: atLeast, atLeast: clampTo(Number(rest), MAX_AMOUNT) }
      : null;
  }

  const flag = codedKind(FLAG_KINDS, FLAG_CODES, head);

  if (flag) {
    return rest === "0" || rest === "1"
      ? { kind: flag, active: rest === "1" }
      : null;
  }

  if (head === TURN_CODE && /^\d{1,4}$/.test(rest)) {
    return { kind: "ownTurn", atMost: clampTo(Number(rest), MAX_AMOUNT) };
  }

  if (head === PROFESSION_CODE) {
    const profession = PROFESSION_SHORTNAMES.find(
      (candidate) => candidate === rest,
    );

    return profession ? { kind: "enemyProfession", profession } : null;
  }

  return null;
};

const encodeBattleAi = ({
  learns,
  healBelow,
  restoreBelow,
  finishAt,
  idle,
}: BattleAi) =>
  `mp${learns ? "l" : "m"}h${healBelow}r${restoreBelow}${finishAt === null ? "" : `f${finishAt}`}${idle.map((skillId) => `i${skillId}`).join("")}`;

export const decodeBattleAi = (part: string): BattleAi | null => {
  const match = AI_PART.exec(part);

  if (!match) return null;

  const finishAt = match[4] === undefined ? null : Number(match[4]);

  return {
    learns: match[1] === "l",
    healBelow: clampTo(Number(match[2]), MAX_PERCENT),
    restoreBelow: clampTo(Number(match[3]), MAX_PERCENT),
    finishAt: finishAt === null || finishAt < 1 ? null : finishAt,
    idle: [...(match[5] ?? "").matchAll(AI_IDLE_PART)]
      .map(([, skillId]) => Number(skillId))
      .slice(0, BATTLE_AI_IDLE_LIMIT),
  };
};

export const encodeBattleTactics = ({
  mode,
  rules,
  fallback,
  ai,
}: BattleTactics) => [
  ...rules.map(
    ({ action, groups }) =>
      `${RULE_PREFIX}${ACTION_CODES.get(action) ?? action}${groups
        .map((group, groupIndex) =>
          group
            .map(
              (condition, index) =>
                `${groupIndex > 0 && index === 0 ? OR_MARK : AND_MARK}${encodeCondition(condition)}`,
            )
            .join(""),
        )
        .join("")}`,
  ),
  ...(fallback === "ai" ? [AI_FALLBACK_PART] : []),
  ...(mode === impliedBattleMode({ rules, fallback })
    ? []
    : [MODE_PARTS[mode]]),
  ...(ai ? [encodeBattleAi(ai)] : []),
];

const conditionCount = (rule: TacticRule) =>
  rule.groups.reduce((total, group) => total + group.length, 0);

export const decodeTacticRule = (part: string): TacticRule | null => {
  const match = RULE_PART.exec(part);

  if (!match) return null;

  const code = match[1] ?? "";
  const groups: TacticCondition[][] = [];
  let decoded = 0;

  for (const [, mark, conditionCode = ""] of (match[2] ?? "").matchAll(
    CONDITION_PART,
  )) {
    const condition = decodeCondition(conditionCode);

    if (mark === OR_MARK || groups.length === 0) groups.push([]);

    if (condition && decoded < TACTIC_CONDITION_LIMIT) {
      groups.at(-1)?.push(condition);
      decoded += 1;
    }
  }

  const readable = groups.filter((group) => group.length > 0);

  if (groups.length > 0 && readable.length === 0) return null;

  return {
    action: CODED_ACTIONS.get(code) ?? Number(code),
    groups: readable,
  };
};

export const isAiFallbackPart = (part: string) => part === AI_FALLBACK_PART;

export const decodeBattleModePart = (part: string): BattleMode | null =>
  BATTLE_MODES.find((mode) => MODE_PARTS[mode] === part) ?? null;

export type TacticConditionAt = {
  readonly rule: number;
  readonly group: number;
  readonly index: number;
};

export type TacticConditionTarget =
  | TacticConditionAt
  | { readonly rule: number; readonly group: "new" };

const withRules = (
  tactics: BattleTactics,
  change: (rules: TacticRule[]) => void,
): BattleTactics => {
  const rules = [...tactics.rules];

  change(rules);

  return { ...tactics, rules };
};

const withGroups = (
  tactics: BattleTactics,
  ruleIndex: number,
  change: (groups: TacticCondition[][]) => void,
): BattleTactics =>
  withRules(tactics, (rules) => {
    const rule = rules[ruleIndex];

    if (!rule) return;

    const groups = rule.groups.map((group) => [...group]);

    change(groups);
    rules[ruleIndex] = {
      ...rule,
      groups: groups.filter((group) => group.length > 0),
    };
  });

export const addTacticRule = (
  tactics: BattleTactics,
  rule: TacticRule,
  at = tactics.rules.length,
): BattleTactics =>
  tactics.rules.length >= TACTIC_RULE_LIMIT
    ? tactics
    : withRules(tactics, (rules) => rules.splice(at, 0, rule));

export const removeTacticRule = (
  tactics: BattleTactics,
  index: number,
): BattleTactics => withRules(tactics, (rules) => rules.splice(index, 1));

export const duplicateTacticRule = (
  tactics: BattleTactics,
  index: number,
): BattleTactics => {
  const rule = tactics.rules[index];

  return rule ? addTacticRule(tactics, rule, index + 1) : tactics;
};

export const moveTacticRule = (
  tactics: BattleTactics,
  from: number,
  to: number,
): BattleTactics => {
  const rules = movedEntries(tactics.rules, from, to);

  return rules ? { ...tactics, rules } : tactics;
};

export const changeTacticAction = (
  tactics: BattleTactics,
  index: number,
  action: number,
): BattleTactics =>
  withRules(tactics, (rules) => {
    const rule = rules[index];

    if (rule) rules[index] = { ...rule, action };
  });

const canAddCondition = (tactics: BattleTactics, ruleIndex: number) => {
  const rule = tactics.rules[ruleIndex];

  return rule !== undefined && conditionCount(rule) < TACTIC_CONDITION_LIMIT;
};

const placeCondition = (
  groups: TacticCondition[][],
  target: TacticConditionTarget,
  condition: TacticCondition,
) => {
  if (target.group === "new") {
    groups.push([condition]);

    return;
  }

  const group = groups[target.group];

  if (group) group.splice(target.index, 0, condition);
  else groups.push([condition]);
};

export const insertTacticCondition = (
  tactics: BattleTactics,
  target: TacticConditionTarget,
  condition: TacticCondition,
): BattleTactics =>
  canAddCondition(tactics, target.rule)
    ? withGroups(tactics, target.rule, (groups) =>
        placeCondition(groups, target, condition),
      )
    : tactics;

export const replaceTacticCondition = (
  tactics: BattleTactics,
  at: TacticConditionAt,
  condition: TacticCondition,
): BattleTactics =>
  withGroups(tactics, at.rule, (groups) =>
    groups[at.group]?.splice(at.index, 1, condition),
  );

export const removeTacticCondition = (
  tactics: BattleTactics,
  at: TacticConditionAt,
): BattleTactics =>
  withGroups(tactics, at.rule, (groups) =>
    groups[at.group]?.splice(at.index, 1),
  );

export const moveTacticCondition = (
  tactics: BattleTactics,
  from: TacticConditionAt,
  to: TacticConditionTarget,
): BattleTactics => {
  const condition = tactics.rules[from.rule]?.groups[from.group]?.[from.index];

  if (!condition) return tactics;

  if (from.rule !== to.rule) {
    return canAddCondition(tactics, to.rule)
      ? insertTacticCondition(
          removeTacticCondition(tactics, from),
          to,
          condition,
        )
      : tactics;
  }

  return withGroups(tactics, from.rule, (groups) => {
    groups[from.group]?.splice(from.index, 1);

    const shifted =
      to.group === from.group && to.index > from.index
        ? { ...to, index: to.index - 1 }
        : to;

    placeCondition(groups, shifted, condition);
  });
};
