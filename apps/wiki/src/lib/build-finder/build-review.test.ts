import { describe, expect, it } from "vitest";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
} from "@lootlog/domain/equipment-set";
import { wornItemsOf } from "@/hooks/use-worn-items";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { reviewBuild } from "./build-review";

const item = (id: number, type: string): CatalogItemDto => ({
  id,
  name: `item ${id}`,
  icon: "",
  stat: "lvl=50;reqp=w",
  lvl: 50,
  rarity: "unique",
  type,
  droppedBy: [],
  revisions: [],
  elasticLevel: false,
  event: false,
  retired: false,
});

const SWORD = item(1, "ONE_HAND_WEAPON");

const OTHER_SWORD = item(2, "ONE_HAND_WEAPON");

const AXE = item(5, "TWO_HAND_WEAPON");

const ARMOR = item(3, "ARMOR");

const BETTER_ARMOR = item(4, "ARMOR");

const itemsById = new Map(
  [SWORD, OTHER_SWORD, ARMOR, BETTER_ARMOR, AXE].map((entry) => [
    entry.id,
    entry,
  ]),
);

const warrior = (items: EquipmentSet["items"]): EquipmentSet => ({
  ...EMPTY_EQUIPMENT_SET,
  profession: "w",
  level: 60,
  items,
});

const TOUGHNESS: SkillDefinition = {
  id: 1,
  name: "toughness",
  description: "",
  level: 25,
  maxRank: 10,
  active: false,
  row: 0,
  column: 0,
  element: "support",
  icon: [0, 0],
  weapons: [],
  ranks: Array.from({ length: 10 }, (_, rank) => `hp=${rank + 1}*lvl`),
};

const FIGHTS = 40;

const winning = (wins: number) => ({
  winRate: wins / FIGHTS,
  margin: 0,
  score: wins / FIGHTS,
  outcomes: Float32Array.from({ length: FIGHTS }, (_, fight) =>
    fight < wins ? 1 : 0,
  ),
});

describe("final review of a found build", () => {
  it("takes back a change that wins no more fights and keeps one that does", async () => {
    const worn = warrior({ weapon: SWORD.id, armor: ARMOR.id });

    const reviewed = await reviewBuild(
      worn,
      warrior({ weapon: OTHER_SWORD.id, armor: BETTER_ARMOR.id }),
      {
        tree: [],
        wornOf: (set) => wornItemsOf({ set, itemsById, symbols: undefined }),
        locked: new Set(),
        maxItemChanges: null,
        score: (set) =>
          Promise.resolve(
            winning(set.items.armor === BETTER_ARMOR.id ? 30 : 10),
          ),
        onStep: () => {},
      },
    );

    expect(reviewed.set.items).toEqual({
      weapon: SWORD.id,
      armor: BETTER_ARMOR.id,
    });
    expect(reviewed.dropped).toBe(1);
  });

  it("keeps only the most valuable swaps when the number of changed items is limited", async () => {
    const worn = warrior({ weapon: SWORD.id, armor: ARMOR.id });

    let batches = 0;

    const reviewed = await reviewBuild(
      worn,
      warrior({ weapon: OTHER_SWORD.id, armor: BETTER_ARMOR.id }),
      {
        tree: [],
        wornOf: (set) => wornItemsOf({ set, itemsById, symbols: undefined }),
        locked: new Set(),
        maxItemChanges: 1,
        score: (set) => {
          batches += 1;

          return Promise.resolve(
            winning(
              5 +
                (set.items.weapon === OTHER_SWORD.id ? 10 : 0) +
                (set.items.armor === BETTER_ARMOR.id ? 20 : 0),
            ),
          );
        },
        onStep: () => {},
      },
    );

    expect(batches).toBe(3);
    expect(reviewed.set.items).toEqual({
      weapon: SWORD.id,
      armor: BETTER_ARMOR.id,
    });
  });

  it("keeps the found skills when the starting layout left points unspent", async () => {
    const worn = warrior({ weapon: SWORD.id });
    const found = { ...worn, skills: { [TOUGHNESS.id]: 10 } };

    const reviewed = await reviewBuild(worn, found, {
      tree: [TOUGHNESS],
      wornOf: (set) => wornItemsOf({ set, itemsById, symbols: undefined }),
      locked: new Set(),
      maxItemChanges: null,
      score: () => Promise.resolve(winning(FIGHTS)),
      onStep: () => {},
    });

    expect(reviewed.set.skills).toEqual(found.skills);
  });
  it("keeps the weapon when reverting it would disable a learned skill", async () => {
    const reviewed = await reviewBuild(
      warrior({ weapon: SWORD.id }),
      { ...warrior({ weapon: AXE.id }), skills: { 1: 10 } },
      {
        tree: [{ ...TOUGHNESS, weapons: ["2h"] }],
        wornOf: (set) => wornItemsOf({ set, itemsById, symbols: undefined }),
        locked: new Set(),
        maxItemChanges: null,
        score: () => Promise.resolve(winning(FIGHTS)),
        onStep: () => {},
      },
    );

    expect(reviewed.set.items.weapon).toBe(AXE.id);
    expect(reviewed.set.skills).toEqual({ 1: 10 });
  });
});
