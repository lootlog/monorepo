import { describe, expect, it } from "bun:test";
import {
  addTacticRule,
  encodeBattleTactics,
  decodeTacticRule,
  EMPTY_BATTLE_TACTICS,
  moveTacticCondition,
  TACTIC_CONDITION_LIMIT,
  type BattleTactics,
  type TacticCondition,
} from "./battle-tactics.js";

const lowHealth: TacticCondition = { kind: "ownHp", below: true, percent: 50 };

const fullCombo: TacticCondition = { kind: "combo", atLeast: 3 };

const poisoned: TacticCondition = { kind: "enemyPoisoned", active: true };

const tacticsOf = (
  ...groupsByRule: (readonly (readonly TacticCondition[])[])[]
): BattleTactics =>
  groupsByRule.reduce(
    (tactics, groups, action) => addTacticRule(tactics, { action, groups }),
    EMPTY_BATTLE_TACTICS,
  );

describe("moving a tactic condition", () => {
  it("turns a condition into its own alternative and drops the emptied group", () => {
    const tactics = tacticsOf([[lowHealth, fullCombo]]);

    const split = moveTacticCondition(
      tactics,
      { rule: 0, group: 0, index: 0 },
      { rule: 0, group: "new" },
    );

    expect(split.rules[0]?.groups).toEqual([[fullCombo], [lowHealth]]);

    expect(
      moveTacticCondition(
        split,
        { rule: 0, group: 1, index: 0 },
        { rule: 0, group: 0, index: 1 },
      ).rules[0]?.groups,
    ).toEqual([[fullCombo, lowHealth]]);
  });

  it("reorders a condition later in its own group", () => {
    const tactics = tacticsOf([[lowHealth, fullCombo, poisoned]]);

    expect(
      moveTacticCondition(
        tactics,
        { rule: 0, group: 0, index: 0 },
        { rule: 0, group: 0, index: 2 },
      ).rules[0]?.groups,
    ).toEqual([[fullCombo, lowHealth, poisoned]]);
  });

  it("moves a condition to another rule unless that rule is full", () => {
    const full = Array.from({ length: TACTIC_CONDITION_LIMIT }, () => poisoned);
    const tactics = tacticsOf([[lowHealth]], [], [full]);

    const moved = moveTacticCondition(
      tactics,
      { rule: 0, group: 0, index: 0 },
      { rule: 1, group: 0, index: 0 },
    );

    expect(moved.rules.map((rule) => rule.groups)).toEqual([
      [],
      [[lowHealth]],
      [full],
    ]);

    expect(
      moveTacticCondition(
        moved,
        { rule: 1, group: 0, index: 0 },
        { rule: 2, group: "new" },
      ),
    ).toBe(moved);
  });
});

it("preserves reactive alternatives and large thresholds in a shared rule", () => {
  const groups: TacticCondition[][] = [
    [
      { kind: "previous", enemy: true, active: false, skillId: 247 },
      { kind: "status", enemy: false, status: "fire", active: true },
    ],
    [
      {
        kind: "compare",
        enemy: true,
        resource: "hp",
        operator: "≤",
        amount: 123456,
        percent: false,
      },
      { kind: "parity", even: false, enemy: false },
    ],
  ];

  const rule = { action: 247, groups };

  const [part] = encodeBattleTactics({
    ...EMPTY_BATTLE_TACTICS,
    mode: "rules",
    rules: [rule],
  });

  expect(decodeTacticRule(part ?? "")).toEqual(rule);
});
