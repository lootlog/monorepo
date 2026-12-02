import { describe, expect, it } from "vitest";
import { otherItemVersions } from "./item-series";

describe("other versions of an item", () => {
  it("finds the numbered tiers and reissues of a name, without unrelated matches", () => {
    const item = { id: 2, name: "Kalinowy kołczan II" };

    const candidates = [
      { id: 1, name: "Kalinowy kołczan I" },
      item,
      { id: 3, name: "Kalinowy kołczan XX" },
      { id: 4, name: "Kalinowy kołczan wojownika" },
      { id: 5, name: "kalinowy kołczan" },
    ];

    expect(otherItemVersions(item, candidates).map(({ id }) => id)).toEqual([
      1, 3, 5,
    ]);
  });
});
