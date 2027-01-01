import { describe, expect, it } from "bun:test";
import {
  type CreatedItem,
  createdItemStats,
  createdItemValue,
  standardBonusAmount,
  findItemCreationIssues,
} from "./item-creation.js";
import { readCreatedItemStat } from "./item-creation-reading.js";
import { itemStatValue } from "./item-stat.js";

const item = (overrides: Partial<CreatedItem>): CreatedItem => ({
  type: "ONE_HAND_WEAPON",
  rarity: "COMMON",
  level: 100,
  professions: "",
  origin: "standard",
  nativeResistance: null,
  damageType: null,
  legendaryBonus: null,
  bonuses: {},
  ...overrides,
});

const stat = (created: CreatedItem, key: string) =>
  itemStatValue(createdItemStats(created), key);

it("applies the shield rebalance to custom items outside the loot catalog", () => {
  expect(
    stat(item({ type: "SHIELD", bonuses: { pierceb: 2 } }), "pierceb"),
  ).toBe("50");
});

describe("created item", () => {
  it("rolls the native weapon damage of its type, rarity and level", () => {
    expect(stat(item({}), "dmg")).toBe("1119,1368");
    expect(
      stat(
        item({ type: "ONE_AND_HALF_HAND_WEAPON", damageType: "wound" }),
        "dmg",
      ),
    ).toBe("1082,1323");
    expect(
      stat(item({ type: "DISTANCE_WEAPON", damageType: "fire" }), "dmg"),
    ).toBe("739,903");
  });

  it("turns bonus counts into the values items carry in the game", () => {
    const created = item({
      bonuses: { da: 1, ds: 2, hp: 1, evade: -1, sa: 1, blok: 2 },
    });

    expect(stat(created, "da")).toBe("33");
    expect(stat(created, "ds")).toBe("115");
    expect(stat(created, "hp")).toBe("616");
    expect(stat(created, "evade")).toBe("-10");
    expect(stat(created, "sa")).toBe("33");
    expect(stat(created, "blok")).toBe("30");
  });

  it("gives armor the native defence of its professions", () => {
    const armor = item({ type: "ARMOR", rarity: "HEROIC", professions: "w" });

    expect(stat(armor, "ac")).toBe("532");
    expect(stat(item({ type: "ARMOR", professions: "pw" }), "hpbon")).toBe("1");
  });

  it("weakens a heroic item to unique strength with a negative rarity modifier", () => {
    expect(
      stat(item({ rarity: "HEROIC", bonuses: { raritymod: -1 } }), "dmg"),
    ).toBe(stat(item({ rarity: "UNIQUE" }), "dmg"));
  });

  it("counts the bonuses left to assign, including the creation bonus", () => {
    const ring = item({
      type: "RING",
      rarity: "LEGENDARY",
      bonuses: { da: 6 },
    });

    expect(findItemCreationIssues(ring).unspentBonuses).toBe(11);
    expect(
      findItemCreationIssues({ ...ring, origin: "reward" }).unspentBonuses,
    ).toBe(12);
    expect(
      findItemCreationIssues(
        item({ type: "ARMOR", level: 300, origin: "folded" }),
      ).unspentBonuses,
    ).toBe(6);
    expect(
      findItemCreationIssues(item({ bonuses: { adest: 1 } })).unspentBonuses,
    ).toBe(2);
  });

  it("flags bonus counts outside the standard range", () => {
    expect(
      findItemCreationIssues(item({ bonuses: { da: 7, ds: -2, abdest: 2 } }))
        .outOfRange,
    ).toEqual(["da", "abdest"]);
  });

  it("is worth what the game pays for an item of its level, type and rarity", () => {
    expect(
      createdItemValue(
        item({ type: "SHIELD", rarity: "LEGENDARY", level: 101 }),
      ),
    ).toBe(245_326);
  });

  it("reads its bonus counts back from the stats it carries", () => {
    const armor = item({
      type: "ARMOR",
      rarity: "HEROIC",
      level: 187,
      professions: "mt",
      nativeResistance: "reslight",
      legendaryBonus: "lastheal",
      bonuses: {
        raritymod: 1,
        armorup: 1,
        di: 2,
        hp: 1,
        adest: 1,
        resfire: -2,
      },
    });

    const read = readCreatedItemStat(
      createdItemStats(armor),
      item({ type: "ARMOR" }),
    );

    expect(read.unmatched).toEqual([]);
    expect(createdItemStats(read.item)).toBe(createdItemStats(armor));
  });

  it("explains a stat with plain bonuses before rarity modifiers", () => {
    const read = readCreatedItemStat(
      "dz=60;crit=2;rarity=unique;lvl=100",
      item({}),
    );

    expect(read.item.bonuses).toEqual({ dz: 1, crit: 2 });
  });

  it("names the stats it cannot explain with bonuses", () => {
    expect(
      readCreatedItemStat("da=33;permbound;lvl=100;rarity=common", item({}))
        .unmatched,
    ).toEqual(["permbound"]);
  });

  it("stops a standard item at its bonus budget and range", () => {
    const sword = item({ rarity: "UNIQUE", bonuses: { ds: 2 } });

    expect(standardBonusAmount(sword, "dz", 5)).toBe(1);
    expect(standardBonusAmount(sword, "da", 9)).toBe(1);
    expect(standardBonusAmount(sword, "ds", -2)).toBe(-2);
    expect(standardBonusAmount(item({ bonuses: { da: 1 } }), "adest", 3)).toBe(
      3,
    );
  });
});
