import { describe, expect, it } from "vitest";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { eventDropPools } from "./event-drop-pools";

const source = (name: string, type: string, lvl: number) => ({
  key: `pl_template_${name}`,
  id: 1,
  name,
  lvl,
  icon: null,
  type,
  retired: false,
  dropRate: null,
});

const item = (
  id: number,
  droppedBy: ReturnType<typeof source>[],
): CatalogItemDtoOutput => ({
  id,
  name: `Item ${id}`,
  icon: "",
  stat: "",
  lvl: 100,
  rarity: "HEROIC",
  type: null,
  droppedBy,
  revisions: [],
  elasticLevel: false,
  event: false,
  retired: false,
});

const kapitan = source("Kapitan Mikodyń", "ELITE3", 0);

const snieznorog = source("Śnieżnoróg", "ELITE3", 300);

const hipotermia = source("Hipotermia", "EVENT_HERO", 215);

const cynga = source("Cynga", "EVENT_HERO", 100);

const pools = (items: CatalogItemDtoOutput[]) =>
  eventDropPools(items).map(({ monsters, items: poolItems }) => [
    monsters.map(({ name }) => name),
    poolItems.map(({ id }) => id),
  ]);

describe("eventDropPools", () => {
  it("lists heroes from the highest level and each shared elite drop once", () => {
    expect(
      pools([
        item(1, [kapitan, snieznorog]),
        item(2, [cynga]),
        item(3, [snieznorog, kapitan]),
        item(4, [snieznorog]),
        item(5, []),
        item(6, [hipotermia]),
      ]),
    ).toEqual([
      [["Hipotermia"], [6]],
      [["Cynga"], [2]],
      [
        ["Kapitan Mikodyń", "Śnieżnoróg"],
        [1, 3],
      ],
      [["Śnieżnoróg"], [4]],
      [[], [5]],
    ]);
  });
});
