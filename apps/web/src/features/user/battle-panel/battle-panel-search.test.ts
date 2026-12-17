import { describe, expect, it } from "vitest";
import { parseSearch } from "@/lib/router/search-string";
import {
  BATTLE_PANEL_FIRST_PAGE,
  battlePanelBattlesSearchParams,
  battlePanelHeadToHeadSearchParams,
  battlePanelPlayerVsPlayerSearchParams,
  battlePanelSingleBattleSearchParams,
  battlePanelStatisticsSearchParams,
  getBattlePanelCursorPaginationForCursor,
  getBattlePanelPageIndex,
  getNextBattlePanelPage,
  getPreviousBattlePanelPage,
} from "./battle-panel-search";

describe("battle panel search params", () => {
  it("parses battle list filters and keeps page with cursor", () => {
    const result = battlePanelBattlesSearchParams.read(
      parseSearch(
        "?world=aldous&type=solo,group&result=won,flee&search=foo&ph=true&characterId=char-1,char-2&startDate=2025-01-01&endDate=2025-01-02&minLevel=40&maxLevel=300&cursor=abc&page=3&matchmaking=true",
      ),
    );

    expect(result).toEqual({
      cursor: "abc",
      page: 3,
      world: "aldous",
      type: ["solo", "group"],
      search: "foo",
      result: ["won", "flee"],
      ph: true,
      matchmaking: true,
      startDate: "2025-01-01",
      endDate: "2025-01-02",
      characterId: ["char-1", "char-2"],
      minLevel: 40,
      maxLevel: 300,
    });
  });

  it("uses battle list defaults and ignores invalid values", () => {
    const result = battlePanelBattlesSearchParams.read(
      parseSearch(
        "?type=raid&result=draw&page=oops&minLevel=oops&maxLevel=oops",
      ),
    );

    expect(result).toEqual({
      page: BATTLE_PANEL_FIRST_PAGE,
      type: [],
      result: [],
      minLevel: 1,
      maxLevel: 500,
    });
  });

  it("parses statistics defaults and filters", () => {
    expect(
      battlePanelStatisticsSearchParams.read(
        parseSearch(
          "?characterId=char-1&period=90d&minLevel=20&maxLevel=250&ph=true&matchmaking=false",
        ),
      ),
    ).toEqual({
      characterId: "char-1",
      period: "90d",
      minLevel: 20,
      maxLevel: 250,
      ph: true,
      matchmaking: false,
    });

    expect(
      battlePanelStatisticsSearchParams.read(parseSearch("?period=invalid")),
    ).toEqual({ period: "30d", minLevel: 1, maxLevel: 500 });
  });

  it("parses H2H pagination, search and sorting defaults", () => {
    expect(
      battlePanelHeadToHeadSearchParams.read(
        parseSearch(
          "?cursor=abc&page=2&search=Opponent&sortBy=winRate&sortOrder=asc",
        ),
      ),
    ).toEqual({
      period: "30d",
      minLevel: 1,
      maxLevel: 500,
      cursor: "abc",
      page: 2,
      search: "Opponent",
      sortBy: "winRate",
      sortOrder: "asc",
    });
  });

  it("parses PvP pagination filters", () => {
    expect(
      battlePanelPlayerVsPlayerSearchParams.read(
        parseSearch("?cursor=abc&page=4"),
      ),
    ).toEqual({
      period: "30d",
      minLevel: 1,
      maxLevel: 500,
      cursor: "abc",
      page: 4,
    });
  });

  it("parses single battle turn without defaulting missing values", () => {
    expect(
      battlePanelSingleBattleSearchParams.read(parseSearch("?turn=12")),
    ).toEqual({ turn: 12 });
    expect(
      battlePanelSingleBattleSearchParams.read(parseSearch("?turn=bad")),
    ).toEqual({ turn: undefined });
  });
});

describe("battle panel battle list route search", () => {
  it("normalizes scalar battle result values from route validation input", () => {
    expect(battlePanelBattlesSearchParams.decode({ result: "lost" })).toEqual({
      result: ["lost"],
    });
  });

  it("omits invalid battle list values during route validation", () => {
    expect(
      battlePanelBattlesSearchParams.decode({
        type: "raid",
        result: "draw",
        page: "oops",
      }),
    ).toEqual({ type: [], result: [], page: undefined });
  });
});

describe("battle panel cursor pagination helpers", () => {
  it("converts URL pages into zero-based page indexes for table footers", () => {
    expect(getBattlePanelPageIndex(1)).toBe(0);
    expect(getBattlePanelPageIndex(3)).toBe(2);
    expect(getBattlePanelPageIndex(-5)).toBe(0);
  });

  it("moves page values forward and backward within valid bounds", () => {
    expect(getNextBattlePanelPage(1)).toBe(2);
    expect(getPreviousBattlePanelPage(3)).toBe(2);
    expect(getPreviousBattlePanelPage(1)).toBe(1);
  });

  it("updates page based on cursor direction", () => {
    expect(
      getBattlePanelCursorPaginationForCursor({
        currentPage: 2,
        nextCursor: "next",
        previousCursor: "prev",
        targetCursor: "next",
      }),
    ).toEqual({ cursor: "next", page: 3 });

    expect(
      getBattlePanelCursorPaginationForCursor({
        currentPage: 2,
        nextCursor: "next",
        previousCursor: "prev",
        targetCursor: "prev",
      }),
    ).toEqual({ cursor: "prev", page: 1 });

    expect(
      getBattlePanelCursorPaginationForCursor({
        currentPage: 2,
        nextCursor: "next",
        previousCursor: "prev",
        targetCursor: undefined,
      }),
    ).toEqual({ cursor: null, page: 1 });
  });
});
