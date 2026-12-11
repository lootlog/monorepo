import { describe, expect, it } from "vitest";
import { parseMargonemProfileLink, wornProfession } from "./margonem-profile";

describe("margonem profile link", () => {
  it("reads the character the link points at", () => {
    expect(
      parseMargonemProfileLink(
        "https://www.margonem.pl/profile/view,9779005#char_159,gordion",
      ),
    ).toEqual({ kind: "character", character: { id: 159, world: "gordion" } });
  });

  it("tells a profile link without a character apart", () => {
    expect(
      parseMargonemProfileLink("margonem.pl/profile/view,9779005"),
    ).toEqual({ kind: "account" });
  });

  it("rejects links that are not profiles", () => {
    expect(
      parseMargonemProfileLink("https://www.margonem.pl/guilds/view,1"),
    ).toBeNull();
  });
});

const worn = (reqp?: string) => ({
  tpl: 1,
  cl: 2,
  stat: reqp === undefined ? "lvl=80" : `lvl=80;reqp=${reqp}`,
});

describe("profession from worn equipment", () => {
  it("picks the one profession every restricted item allows", () => {
    expect(wornProfession([worn("w"), worn("pw"), worn()])).toBe("w");
  });

  it("stays unknown while the items allow several professions", () => {
    expect(wornProfession([worn("pw"), worn("bhmptw")])).toBeNull();
  });
});
