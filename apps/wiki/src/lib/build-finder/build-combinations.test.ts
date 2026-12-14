import { describe, expect, it } from "vitest";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
} from "@lootlog/domain/equipment-set";
import { seededRandom } from "@/lib/fight/fight-random";
import type { Scored } from "./build-duel";
import { searchCombinations, type SlotGene } from "./build-combinations";

const CURSE_RING = 1;

const PLAIN_RING = 2;

const CURSE_HELMET = 3;

const PLAIN_HELMET = 4;

const BOOTS = 5;

const LEGENDARY = new Map([
  [CURSE_RING, "curse"],
  [CURSE_HELMET, "curse"],
]);

const gene = (itemId: number): SlotGene => ({
  itemId,
  upgrade: undefined,
  legendary: LEGENDARY.get(itemId),
});

const worn = (ring: number, helmet: number): EquipmentSet => ({
  ...EMPTY_EQUIPMENT_SET,
  items: { ring, helmet, boots: BOOTS },
});

const winRateOf = (set: EquipmentSet) => {
  const curses = [set.items.ring, set.items.helmet].filter(
    (itemId) => LEGENDARY.get(itemId ?? 0) === "curse",
  ).length;

  const strongHelmet = set.items.helmet === CURSE_HELMET ? 0.3 : 0;

  return curses === 1 ? 0.4 + strongHelmet : 0.35;
};

const scoredOf = (set: EquipmentSet): Scored => {
  const winRate = winRateOf(set);

  return {
    set,
    score: {
      winRate,
      margin: 0,
      score: winRate,
      outcomes: Float32Array.of(winRate),
    },
  };
};

describe("searching slot combinations", () => {
  it("moves a legendary bonus to another slot when each single swap is worse", async () => {
    const start = scoredOf(worn(CURSE_RING, PLAIN_HELMET));

    const found = await searchCombinations({
      start,
      genes: new Map([
        ["ring", [gene(CURSE_RING), gene(PLAIN_RING)]],
        ["helmet", [gene(PLAIN_HELMET), gene(CURSE_HELMET)]],
      ]),
      wear: (set, slotId, { itemId }) => ({
        ...set,
        items: { ...set.items, [slotId]: itemId },
      }),
      isWearable: () => true,
      score: async (sets) => sets.map(scoredOf),
      legendaryOf: (itemId) => LEGENDARY.get(itemId ?? 0),
      random: seededRandom(1),
    });

    expect(found[0]?.set.items).toEqual({
      ring: PLAIN_RING,
      helmet: CURSE_HELMET,
      boots: BOOTS,
    });
  });
});
