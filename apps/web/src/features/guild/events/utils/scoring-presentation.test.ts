import { describe, expect, it } from "vitest";
import { getScoringBreakdown, getScoringItems } from "./scoring-presentation";

describe("scoring presentation", () => {
  it("keeps manual adjustments outside bonus and cap calculations", () => {
    const scoring = getScoringBreakdown({
      points: 2.3,
      basePoints: 1,
      manualAdjustmentPoints: 0.5,
      bonusBreakdown: [{ ruleId: "bonus", ruleName: "Bonus", points: 1.2 }],
    });

    expect(scoring.bonusPoints).toBe(1.2);
    expect(scoring.capReduction).toBeCloseTo(0.4);

    const items = getScoringItems({
      ...scoring,
      t: (key) => key,
    });

    expect(items.map((item) => item.value)).toEqual([
      "1",
      "+1.2",
      "-0.4",
      "+0.5",
    ]);
  });
  it("shows no cap reduction when fractional bonuses add up to the total", () => {
    expect(
      getScoringBreakdown({
        points: 1.6667,
        basePoints: 1,
        bonusBreakdown: [
          { ruleId: "bonus", ruleName: "Bonus", points: 0.6667 },
        ],
      }).capReduction,
    ).toBe(0);
    expect(
      getScoringBreakdown({
        points: 0.3,
        basePoints: 0.1,
        bonusBreakdown: [{ ruleId: "bonus", ruleName: "Bonus", points: 0.2 }],
      }).capReduction,
    ).toBe(0);
  });
  it("uses the legacy bonus fallback when no explicit breakdown is available", () => {
    expect(
      getScoringBreakdown({
        points: 1.5,
        basePoints: 1,
        manualAdjustmentPoints: null,
        bonusBreakdown: null,
      }),
    ).toMatchObject({
      bonusPoints: 0.5,
      capReduction: 0,
      manualAdjustmentPoints: 0,
    });
  });
});
