import { describe, expect, it } from "vitest";
import { withStatRate } from "./battle-stat-rate";
import { createBattleWarrior } from "./battle-warrior-fixture";

describe("stat rate", () => {
  it("adds the share of attacks to counts that depend on them", () => {
    const warrior = createBattleWarrior({
      attacks: 8,
      attacksReceived: 3,
      criticalHits: 3,
      evasions: 1,
    });

    expect(withStatRate("3", warrior, "criticalHits")).toBe("3 (38%)");
    expect(withStatRate("1", warrior, "evasions")).toBe("1 (33%)");
  });

  it("leaves a count alone when the battle recorded no attacks for it", () => {
    const warrior = createBattleWarrior({ criticalHits: 3 });

    expect(withStatRate("3", warrior, "criticalHits")).toBe("3");
    expect(withStatRate("120", warrior, "damageDealt")).toBe("120");
  });
});
