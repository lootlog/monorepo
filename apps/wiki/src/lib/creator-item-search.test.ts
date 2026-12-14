import { describe, expect, it } from "vitest";
import { creatorItemsMatching } from "./creator-item-search";
import { toCatalogParams } from "./items-search";
import { EMPTY_TEST_ITEM_DRAFT, toCatalogItem } from "./test-items";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";

const creatorItem = (
  id: number,
  name: string,
  item: Partial<typeof EMPTY_TEST_ITEM_DRAFT.item>,
) =>
  toCatalogItem({
    id,
    name,
    icon: "",
    item: { ...EMPTY_TEST_ITEM_DRAFT.item, ...item },
  });

const quiver = creatorItem(1, "Kołczan łowcy", {
  type: "QUIVER",
  level: 120,
  professions: "h",
});

const shield = creatorItem(2, "Tarcza dla każdego", {
  type: "SHIELD",
  level: 80,
});

const ring = creatorItem(3, "Pierścień maga", {
  type: "RING",
  level: 200,
  professions: "m",
});

const names = (search: Partial<typeof EMPTY_ITEMS_SEARCH>) =>
  creatorItemsMatching(
    [quiver, shield, ring],
    toCatalogParams({ ...EMPTY_ITEMS_SEARCH, ...search }),
  ).map(({ name }) => name);

describe("creator items on the item list", () => {
  it("follows the list filters the way the catalog applies them", () => {
    expect(names({})).toEqual([
      "Pierścień maga",
      "Kołczan łowcy",
      "Tarcza dla każdego",
    ]);
    expect(names({ professions: "h" })).toEqual([
      "Kołczan łowcy",
      "Tarcza dla każdego",
    ]);
    expect(names({ slot: "secondary", maxLevel: 100 })).toEqual([
      "Tarcza dla każdego",
    ]);
    expect(names({ query: "kołczan" })).toEqual(["Kołczan łowcy"]);
    expect(names({ sort: "lvl:asc" })[0]).toBe("Tarcza dla każdego");
  });

  it("leaves them out of filters only real items can meet", () => {
    expect(names({ scope: "other" })).toEqual([]);
    expect(names({ bosses: "HERO" })).toEqual([]);
    expect(names({ events: "only" })).toEqual([]);
    expect(names({ retired: "only" })).toEqual([]);
  });
});
