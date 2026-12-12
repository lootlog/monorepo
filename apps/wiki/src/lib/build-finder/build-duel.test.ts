import { describe, expect, it } from "vitest";
import { EMPTY_EQUIPMENT_SET } from "@lootlog/domain/equipment-set";
import { filled, type Scored } from "./build-duel";

const scored = (level: number, winRate: number): Scored => ({
  set: { ...EMPTY_EQUIPMENT_SET, level },
  score: { winRate, margin: 0, score: winRate, error: 0.03 },
});

describe("filling an empty bonus or socket", () => {
  it("skips a choice that leaves every fight as it was", () => {
    const empty = scored(1, 0.5);
    const unusedStat = scored(2, 0.5);
    const unluckyStat = scored(3, 0.48);

    expect(filled(empty, [unusedStat, unluckyStat])).toBe(unluckyStat);
  });

  it("still fills the slot when no choice changes a fight", () => {
    const empty = scored(1, 0.5);
    const unusedStat = scored(2, 0.5);

    expect(filled(empty, [unusedStat, scored(3, 0.5)])).toBe(unusedStat);
  });
});
