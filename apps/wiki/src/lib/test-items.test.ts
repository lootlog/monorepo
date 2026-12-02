import { EquipmentSetCode } from "@lootlog/schema/equipment-sets";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  decodeEquipmentSet,
  EMPTY_EQUIPMENT_SET,
  encodeEquipmentSet,
} from "./equipment-set";
import { nextTestItemId } from "./test-items";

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
