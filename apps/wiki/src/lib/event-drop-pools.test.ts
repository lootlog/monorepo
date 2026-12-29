import type { CatalogItemDto } from "@lootlog/client/catalog";
import { describe, expect, it } from "vitest";
import { droppedItem, dropSource } from "./catalog-item.fixtures";
import { eventDropPools } from "./event-drop-pools";

const kapitan = dropSource("Kapitan Mikodyń", "ELITE3", 0);

const snieznorog = dropSource("Śnieżnoróg", "ELITE3", 300);

const hipotermia = dropSource("Hipotermia", "EVENT_HERO", 215);

const cynga = dropSource("Cynga", "EVENT_HERO", 100);

const pools = (items: CatalogItemDto[]) =>
  eventDropPools(items).map(({ monsters, items: poolItems }) => [
    monsters.map(({ name }) => name),
    poolItems.map(({ id }) => id),
  ]);

describe("eventDropPools", () => {
  it("lists heroes from the highest level and each shared elite drop once", () => {
    expect(
      pools([
        droppedItem(1, [kapitan, snieznorog]),
        droppedItem(2, [cynga]),
        droppedItem(3, [snieznorog, kapitan]),
        droppedItem(4, [snieznorog]),
        droppedItem(5, []),
        droppedItem(6, [hipotermia]),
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
