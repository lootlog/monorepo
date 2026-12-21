import { describe, expect, it } from "vitest";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
} from "@lootlog/domain/equipment-set";
import { wornItemsOf } from "@/hooks/use-worn-items";
import type { SkillDefinition, SkillWeapon } from "@/lib/skills/skill-tree";
import { withoutDeadSkills } from "./build-skill-moves";

const AXE: CatalogItemDto = {
  id: 1,
  name: "axe",
  icon: "",
  stat: "lvl=30;reqp=w",
  lvl: 30,
  rarity: "unique",
  type: "TWO_HAND_WEAPON",
  droppedBy: [],
  revisions: [],
  elasticLevel: false,
  event: false,
  retired: false,
};

const skill = (
  id: number,
  level: number,
  weapons: readonly SkillWeapon[],
): SkillDefinition => ({
  id,
  name: `skill ${id}`,
  description: "",
  level,
  maxRank: 10,
  active: false,
  row: 0,
  column: id,
  element: "support",
  icon: [0, 0],
  weapons,
  ranks: Array.from({ length: 10 }, (_, rank) => `hp=${rank + 1}`),
});

const TWO_HANDED = skill(1, 25, ["2h"]);

const ONE_HANDED = skill(2, 25, ["1h"]);

const HIGHER_TIER = skill(3, 35, []);

const tree = [TWO_HANDED, ONE_HANDED, HIGHER_TIER];

const context = {
  tree,
  wornOf: (set: EquipmentSet) =>
    wornItemsOf({
      set,
      itemsById: new Map([[AXE.id, AXE]]),
      symbols: undefined,
    }),
};

describe("skills that do not work with the worn weapon", () => {
  it("moves their points to a working skill when a higher tier still needs them", () => {
    const set: EquipmentSet = {
      ...EMPTY_EQUIPMENT_SET,
      profession: "w",
      level: 35,
      items: { weapon: AXE.id },
      skills: { [ONE_HANDED.id]: 10, [HIGHER_TIER.id]: 1 },
    };

    expect(withoutDeadSkills(context, set).skills).toEqual({
      [TWO_HANDED.id]: 10,
      [HIGHER_TIER.id]: 1,
    });
  });
  it("moves blocked ranks above a full first tier without relocking later skills", () => {
    const later = skill(4, 45, []);
    const intermediate = skill(5, 35, ["1h"]);

    const set: EquipmentSet = {
      ...EMPTY_EQUIPMENT_SET,
      profession: "w",
      level: 45,
      items: { weapon: AXE.id },
      skills: {
        [ONE_HANDED.id]: 4,
        [TWO_HANDED.id]: 10,
        [intermediate.id]: 6,
        [later.id]: 1,
      },
    };

    expect(
      withoutDeadSkills(
        { ...context, tree: [...tree, intermediate, later] },
        set,
      ).skills,
    ).toEqual({
      [TWO_HANDED.id]: 10,
      [HIGHER_TIER.id]: 10,
      [later.id]: 1,
    });
  });
  it("releases a locked tier when no compatible prerequisite exists", () => {
    const set: EquipmentSet = {
      ...EMPTY_EQUIPMENT_SET,
      profession: "w",
      level: 35,
      items: { weapon: AXE.id },
      skills: { [ONE_HANDED.id]: 10, [HIGHER_TIER.id]: 1 },
    };

    expect(
      withoutDeadSkills({ ...context, tree: [ONE_HANDED, HIGHER_TIER] }, set)
        .skills,
    ).toEqual({});
  });
});
