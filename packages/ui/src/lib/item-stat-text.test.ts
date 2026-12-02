import { describe, expect, it } from "vitest";
import { itemStatParts } from "./item-stat-text";

describe("itemStatParts", () => {
  it("names a stat once and keeps its value apart", () => {
    expect(itemStatParts({ key: "dmg", value: "10 - 20" })).toEqual({
      label: "Obrażenia fizyczne",
      valueTemplate: "<value>10 - 20</value>",
    });
  });

  it("marks where the value stood inside the sentence", () => {
    expect(itemStatParts({ key: "abdest", value: 551 }).label).toBe(
      "Niszczenie … absorpcji przed atakiem",
    );
  });

  it("reads a legendary bonus without its wrapping tag", () => {
    const parts = itemStatParts({ key: "legbon.curse", value: 18 });

    expect(parts.label).toMatch(/^Klątwa: /);
    expect(parts.label).not.toContain("<");
    expect(parts.valueTemplate).toBe("<value>18%</value>");
  });
});
