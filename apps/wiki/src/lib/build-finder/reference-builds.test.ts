import { describe, expect, it } from "vitest";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import leagues from "./reference-builds.json";
import { findReferenceArchetype } from "./reference-archetypes";
import { isReferenceKey, referenceRoster } from "./reference-builds";

const LEVELS = Object.keys(leagues).map(Number);

describe("reference builds", () => {
  it.each(LEVELS)(
    "holds a playable build of every profession at level %i",
    (level) => {
      const roster = referenceRoster(level);

      expect(new Set(roster.map(({ set }) => set.profession))).toEqual(
        new Set(PROFESSION_SHORTNAMES),
      );

      for (const { archetype, set } of roster) {
        expect(
          archetype === null
            ? set.profession
            : findReferenceArchetype(archetype)?.profession,
        ).toBe(set.profession);

        expect(set.level).toBe(level);
        expect(set.tactics.fallback).toBe("queue");
        expect(set.items.weapon).toBeDefined();
      }
    },
  );

  it.each(Object.entries<Readonly<Record<string, string>>>(leagues))(
    "names only known archetypes or professions at level %s",
    (_level, league) => {
      expect(Object.keys(league).filter((key) => !isReferenceKey(key))).toEqual(
        [],
      );
    },
  );

  it("faces a character with the league of the highest level it has reached", () => {
    const lowest = Math.min(...LEVELS);

    expect(referenceRoster(lowest - 1)).toEqual([]);
    expect(
      new Set(referenceRoster(lowest + 1).map(({ set }) => set.level)),
    ).toEqual(new Set([lowest]));
  });
});
