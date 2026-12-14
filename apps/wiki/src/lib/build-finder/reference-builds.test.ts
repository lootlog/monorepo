import { describe, expect, it } from "vitest";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import leagues from "./reference-builds.json";
import { referenceRoster } from "./reference-builds";

describe("reference builds", () => {
  it.each(Object.keys(leagues).map(Number))(
    "holds a playable build of every profession at level %i",
    (level) => {
      const roster = referenceRoster(level);

      expect(roster.map(({ profession }) => profession)).toEqual([
        ...PROFESSION_SHORTNAMES,
      ]);

      for (const set of roster) {
        expect(set.level).toBe(level);
        expect(set.tactics.fallback).toBe("queue");
        expect(Object.keys(set.items).length).toBeGreaterThan(0);
      }
    },
  );

  it("faces a character with the league of the highest level it has reached", () => {
    const lowest = Math.min(...Object.keys(leagues).map(Number));

    expect(referenceRoster(lowest - 1)).toEqual([]);
    expect(referenceRoster(lowest + 1).map(({ level }) => level)).toEqual(
      PROFESSION_SHORTNAMES.map(() => lowest),
    );
  });
});
