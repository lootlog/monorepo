import { describe, expect, it } from "vitest";
import { NORMAL_ATTACK } from "@lootlog/domain/battle-mastery";
import type { TacticRule } from "@lootlog/domain/battle-tactics";
import { withoutDeadRules } from "./tactic-rule-pruning";

const HEAL = 78;

const healBelow = (percent: number): TacticRule => ({
  action: HEAL,
  groups: [[{ kind: "ownHp", below: true, percent }]],
});

const OPENER: TacticRule = {
  action: NORMAL_ATTACK,
  groups: [[{ kind: "ownTurn", atMost: 1 }]],
};

const RESCUE: TacticRule = {
  action: HEAL,
  groups: [
    [{ kind: "ownHp", below: true, percent: 30 }],
    [{ kind: "ownDamageOverTime", active: true }],
  ],
};

const pruned = (rules: readonly TacticRule[]) =>
  withoutDeadRules(rules, ({ action }) => action);

describe("tactic rule pruning", () => {
  it("drops what an earlier rule for the same action always answers first", () => {
    expect(pruned([healBelow(50), OPENER, RESCUE, healBelow(40)])).toEqual([
      healBelow(50),
      OPENER,
      { action: HEAL, groups: [[{ kind: "ownDamageOverTime", active: true }]] },
    ]);
  });

  it("drops a rule whose next neighbour does the same on a wider condition", () => {
    expect(pruned([healBelow(40), healBelow(50)])).toEqual([healBelow(50)]);
  });

  it("keeps the threshold itself reachable after a strict comparison", () => {
    const turn = {
      kind: "compare",
      enemy: false,
      resource: "turn",
      percent: false,
      amount: 4,
    } as const;

    const before: TacticRule = {
      action: HEAL,
      groups: [[{ ...turn, operator: "<" }]],
    };

    const through: TacticRule = {
      action: HEAL,
      groups: [[{ ...turn, operator: "≤" }]],
    };

    expect(pruned([before, OPENER, through])).toEqual([
      before,
      OPENER,
      through,
    ]);
    expect(pruned([through, OPENER, before])).toEqual([through, OPENER]);
  });

  it("preserves independent reactions to a different fighter, skill, status or unit", () => {
    const rules: TacticRule[] = [
      {
        action: HEAL,
        groups: [
          [{ kind: "previous", skillId: 247, enemy: false, active: true }],
          [{ kind: "previous", skillId: 21, enemy: false, active: true }],
          [{ kind: "status", enemy: true, status: "wound", active: true }],
          [{ kind: "status", enemy: false, status: "wound", active: true }],
          [{ kind: "parity", enemy: false, even: true }],
          [{ kind: "parity", enemy: true, even: true }],
          [
            {
              kind: "compare",
              enemy: false,
              resource: "hp",
              operator: "<",
              amount: 50,
              percent: true,
            },
          ],
          [
            {
              kind: "compare",
              enemy: false,
              resource: "hp",
              operator: "<",
              amount: 50,
              percent: false,
            },
          ],
        ],
      },
    ];

    expect(pruned(rules)).toEqual(rules);
  });

  it("keeps a narrow rule that outranks another action in between", () => {
    const rules = [healBelow(40), OPENER, healBelow(50)];

    expect(pruned(rules)).toEqual(rules);
  });
});
