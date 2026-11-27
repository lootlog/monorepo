import { describe, expect, it } from "bun:test";
import { wrappedHeadlineFigures } from "./wrapped-headline.js";

const year = {
  loots: { total: 12843, legends: 37 },
  kills: { total: 284519 },
  pvp: { wins: 1284, losses: 97 },
  online: { minutes: 61234 },
};

describe("wrappedHeadlineFigures", () => {
  it("shows four figures, preferring PvP and hours over kills", () => {
    expect(wrappedHeadlineFigures(year)).toEqual([
      { label: "Łupy", value: "12 843" },
      { label: "Legendy", value: "37" },
      { label: "PvP", value: "1 284:97" },
      { label: "Godziny", value: "1 021" },
    ]);
  });

  it("fills in with kills when PvP or presence was not tracked", () => {
    expect(
      wrappedHeadlineFigures({ ...year, pvp: null }).map(({ label }) => label),
    ).toEqual(["Łupy", "Legendy", "Godziny", "Zabicia"]);
    expect(
      wrappedHeadlineFigures({ ...year, pvp: null, online: null }),
    ).toEqual([
      { label: "Łupy", value: "12 843" },
      { label: "Legendy", value: "37" },
      { label: "Zabicia", value: "284 519" },
    ]);
  });
});
