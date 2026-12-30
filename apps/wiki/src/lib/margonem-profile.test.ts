import { describe, expect, it } from "vitest";
import { parseMargonemProfileLink, wornProfession } from "./margonem-profile";

describe("margonem profile link", () => {
  it.each([
    "https://www.margonem.pl/profile/view,9779005#char_159,gordion",
    "margonem.pl/profile/view,9779005?source=chat#char_159,Gordion",
  ])("reads the exact character from %s", (link) => {
    expect(parseMargonemProfileLink(link)).toEqual({
      kind: "character",
      character: { id: 159, world: "gordion" },
    });
  });

  it("tells a profile link without a character apart", () => {
    expect(
      parseMargonemProfileLink("margonem.pl/profile/view,9779005"),
    ).toEqual({ kind: "account" });
  });

  it.each([
    "https://www.margonem.pl/guilds/view,1",
    "https://example.org/margonem.pl/profile/view,123#char_159,gordion",
    "https://www.margonem.pl/profile/view,123#char_159,gordion-kopia",
    "https://www.margonem.pl/profile/view,123#char_0,gordion",
    "https://www.margonem.pl/profile/view,1234abc#char_159,gordion",
  ])(
    "rejects an invalid profile instead of importing a partial match from %s",
    (link) => {
      expect(parseMargonemProfileLink(link)).toBeNull();
    },
  );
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
