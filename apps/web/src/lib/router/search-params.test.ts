import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  defineSearchParams,
  SearchParamBoolean,
  SearchParamInteger,
  searchParamList,
  searchParamLiteral,
} from "./search-params";
import { parseSearch, stringifySearch } from "./search-string";

const params = defineSearchParams(
  {
    players: searchParamList(Schema.String),
    rarities: searchParamList(Schema.Literals(["HEROIC", "LEGENDARY"])),
    period: searchParamLiteral(["7d", "30d"]),
    page: SearchParamInteger,
    ph: SearchParamBoolean,
  },
  { players: [], rarities: [], period: "30d", page: 1 },
);

const readUrl = (search: string) => params.read(parseSearch(search));

describe("search params", () => {
  it("reads shared comma-separated lists the same as repeated keys", () => {
    expect(readUrl("?players=Ala,Ola&rarities=HEROIC,LEGENDARY")).toEqual(
      readUrl("?players=Ala&players=Ola&rarities=HEROIC&rarities=LEGENDARY"),
    );
    expect(readUrl("?players=Ala,Ola").players).toEqual(["Ala", "Ola"]);
  });

  it("keeps a list item that contains a comma through the URL", () => {
    const written = stringifySearch(
      params.write({ players: ["Kowalski, Jan"] }),
    );

    expect(readUrl(written).players).toEqual(["Kowalski, Jan"]);
    expect(readUrl("?players=Kowalski%252C%20Jan,Ola").players).toEqual([
      "Kowalski, Jan",
      "Ola",
    ]);
  });

  it("falls back to defaults for invalid values", () => {
    expect(
      readUrl("?rarities=HEROIC,COMMON&period=1y&page=oops&ph=yes"),
    ).toEqual({
      players: [],
      rarities: ["HEROIC"],
      period: "30d",
      page: 1,
      ph: false,
    });
  });

  it("drops default and cleared values from the URL", () => {
    expect(
      stringifySearch(
        params.write({ period: "30d", page: 1, players: null, ph: true }),
      ),
    ).toBe("?ph=true");
  });
});
