import { describe, expect, it } from "vitest";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
} from "@lootlog/domain/equipment-set";
import type { FightScore } from "@/lib/fight/fight-run";
import { setFighterProfile } from "@/lib/fight/fighter-profile";
import { findMatchups, substituteOf } from "./build-substitutes";

const SHIELD = 3;

const PIERCE_SHIELD = 4;

const BASE: EquipmentSet = {
  ...EMPTY_EQUIPMENT_SET,
  profession: "p",
  level: 60,
  items: { weapon: 1, secondary: SHIELD, armor: 2 },
  upgrades: {
    secondary: { level: 5, bonus: "hp" },
    armor: { level: 5, bonus: "hp" },
  },
};

const TAILORED: EquipmentSet = {
  ...BASE,
  items: { ...BASE.items, secondary: PIERCE_SHIELD },
  upgrades: {
    secondary: { level: 5, bonus: "da" },
    armor: { level: 5, bonus: "da" },
  },
};

const opponent = (archetype: "h-poison" | "m-fire", profession: "h" | "m") => {
  const set = { ...EMPTY_EQUIPMENT_SET, profession, level: 60 };
  const profile = setFighterProfile(set, new Map(), []);

  if (!profile) throw new Error("A set with a profession has a profile.");

  return { archetype, set, profile };
};

const HUNTER = opponent("h-poison", "h");

const MAGE = opponent("m-fire", "m");

const steady = (winRate: number): FightScore => ({
  winRate,
  margin: 0,
  score: winRate,
  outcomes: Float32Array.from({ length: 100 }, (_, run) =>
    run < winRate * 100 ? 1 : 0,
  ),
});

describe("substituteOf", () => {
  it("swaps only the slots that hold another item and leaves the rest of the build as it was", () => {
    expect(substituteOf(BASE, TAILORED)).toEqual({
      slots: ["secondary"],
      set: {
        ...BASE,
        items: { ...BASE.items, secondary: PIERCE_SHIELD },
        upgrades: {
          secondary: { level: 5, bonus: "da" },
          armor: { level: 5, bonus: "hp" },
        },
      },
    });
  });

  it("offers nothing when the tailored build wears the same items", () => {
    expect(
      substituteOf(BASE, { ...BASE, upgrades: TAILORED.upgrades }),
    ).toBeNull();
  });
});

describe("findMatchups", () => {
  it("keeps a substitute only against the opponent it clearly beats more often", async () => {
    const matchups = await findMatchups(
      [HUNTER, MAGE],
      {
        worn: EMPTY_EQUIPMENT_SET,
        found: BASE,
        swaps: [{ set: TAILORED, slots: ["secondary"] }],
      },
      {
        score: (set, faced, _runs, screening) =>
          Promise.resolve(
            steady(
              set === EMPTY_EQUIPMENT_SET
                ? 0.1
                : set.items.secondary === PIERCE_SHIELD &&
                    (screening || faced === HUNTER.profile)
                  ? 0.9
                  : 0.5,
            ),
          ),
        onStep: () => {},
      },
    );

    expect(
      matchups?.map(({ archetype, current, proposed, substitute }) => [
        archetype,
        current,
        proposed,
        substitute?.winRate,
        substitute?.slots,
      ]),
    ).toEqual([
      ["h-poison", 0.1, 0.5, 0.9, ["secondary"]],
      ["m-fire", 0.1, 0.5, undefined, undefined],
    ]);
  });
});
