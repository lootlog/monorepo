import { expect, it } from "bun:test";
import { BattleProcessor } from "../src/battle-processor.js";

it("processes a legacy parsed-only battle payload", () => {
  const result = new BattleProcessor().processParsedBattle({
    accountId: "test-account",
    characterId: "1",
    world: "test-world",
    duration: 2500,
    warriors: {
      "1": {
        originalId: 1,
        name: "LegacyUser",
        lvl: 50,
        prof: "w",
        icon: "icon1",
        team: 1,
      },
      "2": {
        originalId: 2,
        name: "LegacyOpponent",
        lvl: 45,
        prof: "p",
        icon: "icon2",
        team: 2,
      },
    },
    events: [
      {
        attackerId: "1",
        defenderId: "2",
        attackerHpPercentage: 100,
        defenderHpPercentage: 70,
        actions: [
          { actionType: "+dmg", param: "300" },
          { actionType: "-dmg", param: "300" },
        ],
      },
    ],
  });

  expect(result.duration).toBe(2500);
  expect(result.battleTimeline).toHaveLength(1);
  expect(result.battleTimeline[0]?.hpByWarrior["2"]).toBe(70);
  expect(result.actionCoverage.handledPercentage).toBe(100);
});
