import { describe, expect, it } from "vitest";
import { readCalculatorId, validateCalculatorSearch } from "./calculator-list";

describe("calculator link", () => {
  it("opens the calculator a link from before the English names points to", () => {
    expect(readCalculatorId("odwiazanie")).toBe("unbind");
    expect(readCalculatorId("#odwiazanie")).toBeUndefined();
    expect(
      validateCalculatorSearch({ calculator: "unik-i-blok" }),
    ).toMatchObject({ calculator: "defence" });
  });

  it("fills a calculator from the link and drops what it cannot use", () => {
    expect(
      validateCalculatorSearch({
        calculator: "legendary-bonus",
        bonus: "verycrit",
        level: "210",
        upgrade: "0",
        rarity: "UPGRADED",
      }),
    ).toStrictEqual({
      calculator: "legendary-bonus",
      bonus: "verycrit",
      level: 210,
      upgrade: undefined,
      rarity: undefined,
    });
  });
});
