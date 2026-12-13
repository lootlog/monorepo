import { describe, expect, it } from "vitest";
import {
  decodeEquipmentSet,
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
import { SKILL_TREE as WARRIOR_SKILLS } from "@/lib/skills/trees/w";
import { optimizeMastery } from "./fight-optimizer";
import { countFights, type Fighters, withSettledAi } from "./fight-run";
import { setFighterProfile } from "./fighter-profile";

const warrior = (level: number): EquipmentSet => ({
  ...EMPTY_EQUIPMENT_SET,
  profession: "w",
  level,
  skills: Object.fromEntries(
    WARRIOR_SKILLS.filter((skill) => skill.level <= level).map((skill) => [
      skill.id,
      3,
    ]),
  ),
});

const profileOf = (set: EquipmentSet) => {
  const profile = setFighterProfile(set, new Map(), WARRIOR_SKILLS);

  if (!profile) throw new Error("The fighter needs a profession.");

  return profile;
};

const MINE = warrior(60);

const FIGHTERS: Fighters = {
  mine: profileOf(MINE),
  opponent: profileOf(warrior(15)),
  names: { mine: "mine", opponent: "opponent" },
  levelAdvantage: true,
};

describe("mastery optimizer", () => {
  it("builds tactic rules that survive being saved with the set", async () => {
    const proposal = await optimizeMastery(FIGHTERS, {
      settle: (fighters) => Promise.resolve(withSettledAi(fighters)),
      seed: 3,
      score: ({ mine }) => {
        const score = mine.tactics.rules.length;

        return Promise.resolve({
          winRate: 0,
          margin: score,
          score,
          outcomes: Float32Array.of(score),
        });
      },
      onProgress: () => {},
    });

    const saved = decodeEquipmentSet(
      encodeEquipmentSet({
        ...MINE,
        mastery: proposal?.mastery ?? MINE.mastery,
        tactics: proposal?.tactics ?? MINE.tactics,
      }),
    );

    expect(proposal?.tactics.rules.length).toBeGreaterThan(0);
    expect(saved.tactics).toEqual(proposal?.tactics);
    expect(saved.mastery).toEqual(proposal?.mastery);
  });

  it.each([4, 6])(
    "conditions a rule only on a resource its skill spends (seed %i)",
    async (seed) => {
      const proposal = await optimizeMastery(FIGHTERS, {
        settle: (fighters) => Promise.resolve(withSettledAi(fighters)),
        seed,
        score: ({ mine }) => {
          const score = mine.tactics.rules.length;

          return Promise.resolve({
            winRate: 0,
            margin: score,
            score,
            outcomes: Float32Array.of(score),
          });
        },
        onProgress: () => {},
      });

      const resourceOf = new Map(
        FIGHTERS.mine.tactics.actives.map(({ id, resource }) => [id, resource]),
      );

      const mismatched = (proposal?.tactics.rules ?? []).filter(
        ({ action, groups }) =>
          groups
            .flat()
            .some(
              ({ kind }) =>
                (kind === "mana" || kind === "energy") &&
                (resourceOf.get(action) ?? kind) !== kind,
            ),
      );

      expect(proposal?.tactics.rules.length).toBeGreaterThan(0);
      expect(mismatched).toEqual([]);
    },
  );

  it("counts the same fights after the fighters cross to a worker", () => {
    expect(countFights(structuredClone(FIGHTERS), 5, 0, 50)).toEqual(
      countFights(FIGHTERS, 5, 0, 50),
    );
  });
});
