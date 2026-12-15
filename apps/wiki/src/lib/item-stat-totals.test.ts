import { describe, expect, it } from "vitest";
import { findRequirementIssues, sumItemStats } from "./item-stat-totals";

describe("equipment set stats", () => {
  it("adds up numeric stats and skips the rest", () => {
    expect(
      sumItemStats(["hp=500;crit=2;binds", "hp=250;legbon=lastheal,200"]),
    ).toEqual({ hp: 750, crit: 2 });
  });

  it("flags an item another profession or a higher level needs", () => {
    const character = { profession: "m" as const, level: 120 };

    expect(findRequirementIssues("reqp=wh;lvl=150", character)).toEqual([
      "profession",
      "level",
    ]);
    expect(findRequirementIssues("reqp=mt;lvl=100", character)).toEqual([]);
  });
});
