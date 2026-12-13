import { describe, expect, it } from "vitest";
import type { EquipmentSlotId } from "@lootlog/domain/equipment-slots";
import {
  SET_STAT_SECTIONS,
  type SetStatDefinition,
} from "@/lib/item-stat-totals";
import { skillEffectLine } from "./skill-effects";
import { setStatValueWithSkills, sumSkillBonuses } from "./skill-stats";
import {
  type SkillDefinition,
  skillPointsAt,
  skillRankRange,
  type SkillWeapon,
  wornSkillWeapons,
} from "./skill-tree";

const skill = (
  id: number,
  level: number,
  ranks: string[],
  weapons: SkillWeapon[] = [],
): SkillDefinition => ({
  id,
  name: `Skill ${id}`,
  description: "",
  level,
  maxRank: 10,
  active: false,
  row: 0,
  column: id,
  element: "support",
  icon: [0, 0],
  weapons,
  ranks: Array.from(
    { length: 10 },
    (_, index) => ranks[index] ?? ranks[0] ?? "",
  ),
});

const first = skill(1, 25, ["crit=4"]);

const second = skill(2, 35, ["hp=3*lvl"]);

const tree = [first, second];

const statById = (id: string) => {
  const stat = SET_STAT_SECTIONS.flatMap(
    (section): readonly SetStatDefinition[] => section.stats,
  ).find((candidate) => candidate.id === id);

  if (!stat) throw new Error(`No set stat ${id}`);

  return stat;
};

describe("skill points", () => {
  it("grows by one a level from 25 and stops at 300", () => {
    expect(skillPointsAt(24)).toBe(0);
    expect(skillPointsAt(25)).toBe(1);
    expect(skillPointsAt(400)).toBe(276);
  });

  it("opens a tier only once the points it asks for are spent", () => {
    expect(skillRankRange(tree, second, { 1: 9 }, 100).max).toBe(0);
    expect(skillRankRange(tree, second, { 1: 10 }, 100).max).toBe(10);
  });

  it("raises a skill only with the points the level leaves", () => {
    expect(skillRankRange(tree, second, { 1: 10 }, 40).max).toBe(6);
  });

  it("keeps the points a learned higher tier stands on", () => {
    expect(skillRankRange(tree, first, { 1: 10, 2: 1 }, 100).min).toBe(10);
    expect(skillRankRange(tree, first, { 1: 10 }, 100).min).toBe(0);
  });

  it("frees every rank of a tree a lower level made unlearnable", () => {
    expect(skillRankRange(tree, first, { 1: 5, 2: 3 }, 100).min).toBe(0);
  });
});

describe("skill stats", () => {
  const twoHanded = skill(3, 25, ["crit=4;hp=3*lvl;ac2_per=20"], ["2h"]);

  it("count only while the set wears what the skill needs", () => {
    expect(sumSkillBonuses([twoHanded], { 3: 1 }, 100, new Set())).toEqual(
      new Map(),
    );
    expect(
      sumSkillBonuses([twoHanded], { 3: 1 }, 100, new Set(["2h"])),
    ).toEqual(
      new Map([
        ["crit", 4],
        ["hp", 300],
        ["ac2_per", 20],
      ]),
    );
  });

  it("raise the armor of items and skills together by a percentage", () => {
    const bonuses = new Map([
      ["ac2_per", 20],
      ["ac", 30],
    ]);

    expect(
      setStatValueWithSkills({ ac: 100 }, statById("ac"), bonuses, 200),
    ).toBe(156);
    expect(setStatValueWithSkills({}, statById("ac"), bonuses, 200)).toBe(36);
  });

  it("turn a percentage of evade into points at the level", () => {
    const bonuses = new Map([["evade_per", 4]]);

    expect(
      setStatValueWithSkills({ evade: 10 }, statById("evade"), bonuses, 300),
    ).toBe(70);
  });
});

describe("worn skill weapons", () => {
  const worn = (weapon: string, secondary?: string) =>
    new Map<EquipmentSlotId, { item: { type: string; stat: string } }>([
      ["weapon", { item: { type: weapon, stat: "" } }],
      ...(secondary
        ? [["secondary", { item: { type: secondary, stat: "" } }] as const]
        : []),
    ]);

  it("count a one-and-a-half-handed weapon as one-handed beside a shield", () => {
    const weapons = wornSkillWeapons(
      worn("ONE_AND_HALF_HAND_WEAPON", "SHIELD"),
    );

    expect([...weapons].sort()).toEqual(["1h", "bs", "sh", "sw"]);
  });

  it("count a one-and-a-half-handed weapon as two-handed without a shield", () => {
    const weapons = wornSkillWeapons(worn("ONE_AND_HALF_HAND_WEAPON"));

    expect([...weapons].sort()).toEqual(["2h", "bs", "sw"]);
  });

  const armed = (
    [weaponType, weaponStat]: readonly [string, string],
    [secondaryType, secondaryStat]: readonly [string, string],
  ) =>
    wornSkillWeapons(
      new Map<EquipmentSlotId, { item: { type: string; stat: string } }>([
        ["weapon", { item: { type: weaponType, stat: weaponStat } }],
        ["secondary", { item: { type: secondaryType, stat: secondaryStat } }],
      ]),
    );

  it("meet a damage requirement with the auxiliary weapon as well", () => {
    const weapons = armed(
      ["ONE_HAND_WEAPON", "wound=25,2188"],
      ["HELP_WEAPON", "poison=134,572"],
    );

    expect([...weapons].sort()).toEqual(["1h", "h", "poison", "sw", "wound"]);
  });

  it("meet a damage requirement with the main weapon, not with the arrows", () => {
    const hunter = (bow: string, quiver: string) =>
      armed(["DISTANCE_WEAPON", bow], ["QUIVER", quiver]);

    expect([...hunter("wound=25,2188", "poison=134,572")].sort()).toEqual([
      "dis",
      "wound",
    ]);
    expect([...hunter("poison=134,572", "")].sort()).toEqual(["dis", "poison"]);
  });
});

describe("skill effect lines", () => {
  it("read as the game's skill window words them", () => {
    expect(skillEffectLine("str2h", "0.1", 100)).toBe(
      "Atak broni dwuręcznej +10% siły (efekt pasywny)",
    );
    expect(skillEffectLine("hp", "3*lvl", 100)).toBe(
      "Życie +300 (rośnie z poziomem postaci, do 300)",
    );
    expect(skillEffectLine("cooldown", "2", 100)).toBe(
      "Czas odnowienia: 2 tury",
    );
  });
});
