import { createdItemStats } from "@lootlog/domain/item-creation";
import { EquipmentSetCode } from "@lootlog/schema/equipment-sets";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  decodeEquipmentSet,
  EMPTY_EQUIPMENT_SET,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
import {
  draftFromCatalogItem,
  EMPTY_TEST_ITEM_DRAFT,
  nextTestItemId,
  toCatalogItem,
} from "./test-items";

describe("test item", () => {
  it("stays in a saved set after it is equipped", () => {
    const id = nextTestItemId([], Date.UTC(2026, 11, 2));
    const set = { ...EMPTY_EQUIPMENT_SET, items: { weapon: id } };
    const code = encodeEquipmentSet(set);

    expect(Schema.is(EquipmentSetCode)(code)).toBe(true);
    expect(decodeEquipmentSet(code).items).toEqual({ weapon: id });
    expect(nextTestItemId([{ id }], Date.UTC(2026, 11, 2))).toBe(id + 1);
  });
});

describe("item based on a catalog item", () => {
  it("keeps the stat of a quest reward that uses its extra bonus", () => {
    const reward = {
      ...EMPTY_TEST_ITEM_DRAFT.item,
      type: "RING",
      rarity: "UNIQUE",
      level: 120,
      professions: "wb",
      origin: "reward",
      bonuses: { hp: 5, crit: 3, ds: 2 },
    } as const;

    const based = draftFromCatalogItem(
      toCatalogItem({
        id: 1,
        name: "Pierścień",
        icon: "pie/p1.gif",
        item: reward,
      }),
    );

    expect(based?.unmatched).toEqual([]);
    expect(based?.draft.item.origin).toBe("reward");
    expect(based?.draft.allowNonstandard).toBe(false);
    expect(based?.draft.baseId).toBe(1);
    expect(createdItemStats(based!.draft.item)).toBe(createdItemStats(reward));
    expect(based?.draft).toMatchObject({
      name: "Pierścień",
      icon: "pie/p1.gif",
    });
  });

  it("is unavailable for items the creator cannot make", () => {
    const potion = {
      ...toCatalogItem({
        id: 1,
        name: "Mikstura",
        icon: "pot/p.gif",
        item: EMPTY_TEST_ITEM_DRAFT.item,
      }),
      type: "CONSUMABLE",
    };

    expect(draftFromCatalogItem(potion)).toBeUndefined();
  });
});
