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

  it("keeps a narrow rule that outranks another action in between", () => {
    const rules = [healBelow(40), OPENER, healBelow(50)];

    expect(pruned(rules)).toEqual(rules);
  });
});
