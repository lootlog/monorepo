import { describe, expect, it } from "vitest";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { withoutDominated } from "./build-pool";

const quiver = (
  id: number,
  lvl: number,
  stat: string,
): CatalogItemDtoOutput => ({
  id,
  name: `quiver ${id}`,
  icon: "",
  stat: `${stat};lvl=${lvl};reqp=h`,
  lvl,
  rarity: "heroic",
  type: "QUIVER",
  droppedBy: [],
  revisions: [],
  elasticLevel: false,
});

const TOP = quiver(1, 300, "acdmg=103;hp=2538;poison=134,572");

const REFORGEABLE = quiver(
  2,
  280,
  "acdmg=92;hp=2301;poison=125,510;lvlnext=281;lvlupgcost=35;lvlupgs=9",
);

const OTHER_KIND = quiver(3, 280, "acdmg=92;evade=40;poison=125,510");

describe("build pool", () => {
  it("drops a lower tier of an item but keeps items with other stats", () => {
    expect(withoutDominated([REFORGEABLE, TOP, OTHER_KIND], 300)).toEqual([
      TOP,
      OTHER_KIND,
    ]);
  });
});
