import { describe, expect, it } from "vitest";
import {
  decodeEquipmentSet,
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
import { SKILL_TREE as WARRIOR_SKILLS } from "@/lib/skills/trees/w";
import { optimizeMastery } from "./fight-optimizer";
import { countFights, fightScore, type Fighters } from "./fight-run";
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
  it("proposes tactic rules that survive being saved with the set", async () => {
    const proposal = await optimizeMastery(FIGHTERS, {
      seed: 3,
      score: (fighters, runs, seed) =>
        Promise.resolve(
          fightScore([countFights(fighters, seed, 0, runs)], runs),
        ),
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

  it("counts the same fights after the fighters cross to a worker", () => {
    expect(countFights(structuredClone(FIGHTERS), 5, 0, 50)).toEqual(
      countFights(FIGHTERS, 5, 0, 50),
    );
  });
});
