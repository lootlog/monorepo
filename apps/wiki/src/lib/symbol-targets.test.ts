import { describe, expect, it } from "vitest";
import { symbolTargetsSearch } from "./symbol-targets";

describe("items a symbol fits", () => {
  it("searches the socketed items of the symbol's classes and levels", () => {
    const search = symbolTargetsSearch(
      "legbon=verycrit,1;permbound;socket_enhancer;target_class=8,10,13;target_max_lvl=100;target_min_lvl=20",
    );

    expect(search).toMatchObject({
      scope: "equipment",
      types: "ARMOR,BOOTS,NECKLACE",
      stats: "socket_content",
      minLevel: 20,
      maxLevel: 100,
    });
  });
});
