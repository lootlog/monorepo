import { describe, expect, it } from "vitest";
import { droppedItem, dropSource } from "./catalog-item.fixtures";
import { groupItemsByMonster } from "./group-items-by-monster";

const names = (groups: ReturnType<typeof groupItemsByMonster>) =>
  groups.map(({ monster, items }) => [
    monster?.name,
    items.map(({ id }) => id),
  ]);

describe("groupItemsByMonster", () => {
  it("lists an item under every monster it drops from", () => {
    const shared = droppedItem(1, [
      dropSource("Haakon", "COLOSSUS"),
      dropSource("Haakon", "TITAN"),
    ]);

    expect(names(groupItemsByMonster([shared, droppedItem(2, [])]))).toEqual([
      ["Haakon", [1]],
      ["Haakon", [1]],
      [undefined, [2]],
    ]);
  });

  it("files an item under the boss it drops from, not an earlier minion", () => {
    const groups = groupItemsByMonster(
      [
        droppedItem(1, [
          dropSource("Szkielet", "ELITE"),
          dropSource("Negthotep", "HERO"),
        ]),
      ],
      ({ type }) => type === "HERO",
    );

    expect(names(groups)).toEqual([["Negthotep", [1]]]);
  });
});
