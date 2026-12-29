import { describe, expect, it } from "vitest";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import leagues from "./reference-builds.json";
import { REFERENCE_ARCHETYPES } from "./reference-archetypes";
import { decodeEquipmentSet } from "@lootlog/domain/equipment-set";
import { referenceRoster } from "./reference-builds";

const LEVELS = Object.keys(leagues).map(Number);

describe("reference builds", () => {
  it.each(LEVELS)(
    "holds a playable build of every profession at level %i",
    (level) => {
      const roster = referenceRoster(level);

      expect(new Set(roster.map(({ set }) => set.profession))).toEqual(
        new Set(PROFESSION_SHORTNAMES),
      );

      for (const { set } of roster) {
        expect(set.level).toBe(level);
        expect(set.tactics.fallback).toBe("queue");
        expect(set.items.weapon).toBeDefined();

        const actions = [
          ...set.mastery.actions,
          ...set.tactics.rules.map((rule) => rule.action),
        ];

        expect(
          actions.filter((action) => action > 0 && !set.skills[action]),
        ).toEqual([]);
      }
    },
  );

  it.each(LEVELS)(
    "can practice against every weapon variant at level %i",
    (level) => {
      const roster = referenceRoster(level);

      for (const { id, profession, secondary } of REFERENCE_ARCHETYPES) {
        const matches = roster.filter(
          (rival) =>
            rival.archetype === id && rival.set.profession === profession,
        );

        expect(matches).toHaveLength(1);
        expect(Boolean(matches[0]?.set.items.secondary)).toBe(
          Boolean(secondary),
        );
      }
    },
  );

  it.each(Object.entries<Readonly<Record<string, string>>>(leagues))(
    "names only known archetypes or professions at level %s",
    (_level, league) => {
      const allowed = new Set<string>([
        ...PROFESSION_SHORTNAMES,
        ...REFERENCE_ARCHETYPES.map(({ id }) => id),
      ]);

      expect(Object.keys(league).filter((key) => !allowed.has(key))).toEqual(
        [],
      );

      for (const profession of PROFESSION_SHORTNAMES) {
        const encoded = league[profession];

        if (encoded === undefined) continue;
        expect(decodeEquipmentSet(encoded).profession).toBe(profession);
      }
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
