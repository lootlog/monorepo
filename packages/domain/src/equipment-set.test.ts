import { battleAi } from "./battle-tactics.js";
import { describe, expect, it } from "bun:test";
import {
  decodeEquipmentSet,
  EMPTY_EQUIPMENT_SET,
  encodeEquipmentSet,
  equipItem,
} from "./equipment-set.js";
import { fittingSecondaryTypes } from "./equipment-slots.js";

describe("equipment set link", () => {
  it("opens the set it was shared from", () => {
    const set = {
      profession: "h" as const,
      level: 250,
      items: {
        blessing: 60_532,
        helmet: 12_345,
        weapon: 678,
        boots: 9,
        armor: 19_775,
        gloves: 41,
      },
      upgrades: {
        weapon: { reforge: 9, level: 5 as const, bonus: "ds" as const },
        boots: { level: 2 as const },
        helmet: { reforge: 3, level: 0 as const },
        armor: {
          level: 5 as const,
          bonus: "hp" as const,
          symbol: "critred" as const,
        },
        gloves: { level: 0 as const, symbol: "curse" as const },
      },
      skills: { 41: 10, 168: 3 },
      mastery: { actions: [-2, 41, -1, 168, 41], repeat: true },
      tactics: {
        mode: "rules" as const,
        rules: [
          {
            action: 168,
            groups: [
              [
                { kind: "ownHp" as const, below: true, percent: 50 },
                { kind: "enemyHp" as const, below: false, percent: 80 },
                { kind: "combo" as const, atLeast: 3 },
              ],
              [
                { kind: "mana" as const, atLeast: 120 },
                { kind: "energy" as const, atLeast: 40 },
              ],
              [{ kind: "skillBuff" as const, active: false }],
            ],
          },
          {
            action: -1,
            groups: [
              [
                { kind: "skillDebuff" as const, active: true },
                { kind: "enemyPoisoned" as const, active: false },
                { kind: "ownDamageOverTime" as const, active: true },
                { kind: "enemyInMelee" as const, active: false },
                { kind: "enemyAbsorb" as const, active: true },
                { kind: "ownTurn" as const, atMost: 1200 },
              ],
            ],
          },
          {
            action: -2,
            groups: [
              [{ kind: "enemyProfession" as const, profession: "m" as const }],
            ],
          },
        ],
        fallback: "ai" as const,
      },
    };

    expect(decodeEquipmentSet(encodeEquipmentSet(set))).toEqual(set);
  });

  it("keeps the readable parts of a mangled link", () => {
    expect(
      decodeEquipmentSet(
        "x999_h12u9_zz_q5_b7u3ds_g4u5xyz_n3-nothing_168x4_7x0_9xx_mbx1_mb1..2_mc41-hx5-c2.zz_mca-zz_mcz",
      ),
    ).toEqual({
      profession: null,
      level: null,
      items: { helmet: 12, boots: 7, gloves: 4, necklace: 3 },
      upgrades: { boots: { level: 3 }, gloves: { level: 5 } },
      skills: { 168: 4 },
      mastery: { actions: [], repeat: false },
      tactics: {
        mode: "rules",
        rules: [{ action: 41, groups: [[{ kind: "combo", atLeast: 2 }]] }],
        fallback: "queue",
      },
    });
  });

  it("reads a link from before battle modes as the mode its tactics imply", () => {
    expect(decodeEquipmentSet("p300_mai").tactics.mode).toBe("ai");
    expect(decodeEquipmentSet("p300").tactics.mode).toBe("queue");
    expect(decodeEquipmentSet("p300_mc41").tactics.mode).toBe("rules");
  });

  it("keeps rules that the chosen battle mode does not use", () => {
    const set = {
      ...EMPTY_EQUIPMENT_SET,
      tactics: {
        mode: "ai" as const,
        rules: [{ action: 41, groups: [] }],
        fallback: "queue" as const,
      },
    };

    expect(decodeEquipmentSet(encodeEquipmentSet(set)).tactics).toEqual(
      set.tactics,
    );
  });

  it("keeps the fighter's own AI settings in a link", () => {
    const set = {
      ...EMPTY_EQUIPMENT_SET,
      tactics: {
        mode: "ai" as const,
        rules: [],
        fallback: "ai" as const,
        ai: {
          learns: false,
          healBelow: 35,
          restoreBelow: 10,
          finishAt: 2,
          idle: [41, 168],
        },
      },
    };

    expect(decodeEquipmentSet(encodeEquipmentSet(set)).tactics).toEqual(
      set.tactics,
    );
  });

  it("keeps a deep search distinct from the same fighter on fast learning", () => {
    const fast = "p300_mai_mplh35r10f2i41";
    const set = decodeEquipmentSet(fast);

    const deep = {
      ...set,
      tactics: {
        ...set.tactics,
        ai: { ...battleAi(set.tactics), depth: "deep" as const },
      },
    };

    expect(encodeEquipmentSet(set)).toBe(fast);
    expect(decodeEquipmentSet(encodeEquipmentSet(deep))).toEqual(deep);
  });

  it.each(["unknown", "exact"] as const)(
    "keeps %s opponent knowledge in shared builds at both learning depths",
    (knowledge) => {
      for (const link of ["p300_mai", "p300_mai_mplh35r10f2i41_mdeep"]) {
        const set = decodeEquipmentSet(link);

        const tactics = {
          ...set.tactics,
          ai: { ...battleAi(set.tactics), knowledge },
        };

        expect(
          decodeEquipmentSet(encodeEquipmentSet({ ...set, tactics })).tactics,
        ).toEqual(tactics);
      }
    },
  );

  it("writes nothing to a link for untouched AI settings", () => {
    expect(encodeEquipmentSet(decodeEquipmentSet("p300_mai"))).toBe("p300_mai");
  });
});

describe("equipping the hands", () => {
  const types = new Map([
    [1, "ONE_HAND_WEAPON"],
    [2, "TWO_HAND_WEAPON"],
    [3, "SHIELD"],
  ]);

  const typeOf = (id: number) => types.get(id);

  const wear = (ids: readonly number[]) =>
    ids.reduce(
      (set, id) =>
        equipItem(set, { id, type: types.get(id) ?? null }, undefined, typeOf),
      EMPTY_EQUIPMENT_SET,
    ).items;

  it("keeps a shield beside a one-handed weapon", () => {
    expect(wear([3, 1])).toEqual({ weapon: 1, secondary: 3 });
  });

  it("takes the shield off for a two-handed weapon, and the weapon off for a shield", () => {
    expect(wear([3, 2])).toEqual({ weapon: 2 });
    expect(wear([2, 3])).toEqual({ secondary: 3 });
  });

  it("offers an unarmed hunter quivers, and what fits the worn weapon otherwise", () => {
    expect(fittingSecondaryTypes(undefined, "h")).toEqual(["QUIVER"]);
    expect(fittingSecondaryTypes(undefined, "m")).toEqual(["ORB_WEAPON"]);
    expect(fittingSecondaryTypes("ONE_HAND_WEAPON", "h")).toEqual([
      "SHIELD",
      "HELP_WEAPON",
    ]);
    expect(fittingSecondaryTypes(undefined, null)).toBeUndefined();
  });
});
