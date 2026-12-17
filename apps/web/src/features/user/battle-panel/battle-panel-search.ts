import { Schema } from "effect";
import { Period } from "@lootlog/schema/http-scalars";
import type { SearchWarrior } from "@/lib/api/battlelog-types";
import {
  defineSearchParams,
  SearchParamBoolean,
  SearchParamInteger,
  SearchParamString,
  searchParamList,
  searchParamLiteral,
} from "@/lib/router/search-params";

export const BATTLE_PANEL_FIRST_PAGE = 1;

export const HEAD_TO_HEAD_SORT_BY_VALUES = [
  "wins",
  "losses",
  "totalBattles",
  "winRate",
  "lastBattleDate",
  "totalRatingDelta",
  "avgRatingDelta",
] as const;

const SORT_ORDER_VALUES = ["asc", "desc"] as const;

const BATTLE_TYPE_VALUES = ["solo", "group"] as const;

const BATTLE_RESULT_VALUES = ["won", "lost", "flee"] as const;

const levelRangeFields = {
  minLevel: SearchParamInteger,
  maxLevel: SearchParamInteger,
};

const levelRangeDefaults = { minLevel: 1, maxLevel: 500 } as const;

const baseFields = {
  ...levelRangeFields,
  characterId: SearchParamString,
  period: searchParamLiteral(Period.literals),
  startDate: SearchParamString,
  endDate: SearchParamString,
  ph: SearchParamBoolean,
  matchmaking: SearchParamBoolean,
};

const baseDefaults = { ...levelRangeDefaults, period: "30d" } as const;

const cursorFields = {
  cursor: SearchParamString,
  page: SearchParamInteger,
};

const cursorDefaults = { page: BATTLE_PANEL_FIRST_PAGE } as const;

export const battlePanelBattlesSearchParams = defineSearchParams(
  {
    ...cursorFields,
    ...levelRangeFields,
    world: SearchParamString,
    type: searchParamList(Schema.Literals(BATTLE_TYPE_VALUES)),
    search: SearchParamString,
    result: searchParamList(Schema.Literals(BATTLE_RESULT_VALUES)),
    ph: SearchParamBoolean,
    matchmaking: SearchParamBoolean,
    startDate: SearchParamString,
    endDate: SearchParamString,
    characterId: searchParamList(Schema.String),
  },
  { ...cursorDefaults, ...levelRangeDefaults },
);

export const battlePanelStatisticsSearchParams = defineSearchParams(
  baseFields,
  baseDefaults,
);

export const battlePanelAbyssSearchParams = defineSearchParams({
  characterId: SearchParamString,
});

export const battlePanelAbyssSeasonSearchParams = defineSearchParams(
  { ...cursorFields, characterId: SearchParamString },
  cursorDefaults,
);

export const battlePanelHeadToHeadSearchParams = defineSearchParams(
  {
    ...baseFields,
    ...cursorFields,
    search: SearchParamString,
    sortBy: searchParamLiteral(HEAD_TO_HEAD_SORT_BY_VALUES),
    sortOrder: searchParamLiteral(SORT_ORDER_VALUES),
  },
  {
    ...baseDefaults,
    ...cursorDefaults,
    sortBy: "totalBattles",
    sortOrder: "desc",
  },
);

export const battlePanelPlayerVsPlayerSearchParams = defineSearchParams(
  { ...baseFields, ...cursorFields, seasonId: SearchParamString },
  { ...baseDefaults, ...cursorDefaults },
);

export const battlePanelSingleBattleSearchParams = defineSearchParams({
  turn: SearchParamInteger,
});

export const getBattlePanelPageIndex = (page: number): number =>
  Math.max(page, BATTLE_PANEL_FIRST_PAGE) - 1;

export const resetBattlePanelCursorPagination = () => ({
  cursor: null,
  page: BATTLE_PANEL_FIRST_PAGE,
});

export const getNextBattlePanelPage = (page: number): number =>
  Math.max(page, BATTLE_PANEL_FIRST_PAGE) + 1;

export const getPreviousBattlePanelPage = (page: number): number =>
  Math.max(page - 1, BATTLE_PANEL_FIRST_PAGE);

export const getBattlePanelCursorPaginationForCursor = ({
  currentPage,
  nextCursor,
  previousCursor,
  targetCursor,
}: {
  currentPage: number;
  nextCursor?: string;
  previousCursor?: string;
  targetCursor: string | undefined;
}) => {
  if (!targetCursor) {
    return resetBattlePanelCursorPagination();
  }

  if (targetCursor === nextCursor) {
    return {
      cursor: targetCursor,
      page: getNextBattlePanelPage(currentPage),
    };
  }

  if (targetCursor === previousCursor) {
    return {
      cursor: targetCursor,
      page: getPreviousBattlePanelPage(currentPage),
    };
  }

  return {
    cursor: targetCursor,
    page: Math.max(currentPage, BATTLE_PANEL_FIRST_PAGE),
  };
};

export const normalizeBattlePanelCharacterId = (
  value: string | null | undefined,
) => {
  if (!value || value === "null") {
    return undefined;
  }

  return value;
};

export const getSelectedWarriorsFromSearch = (
  search: string | undefined,
): SearchWarrior[] => {
  if (!search) return [];

  return search
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => ({
      name,
      icon: "",
      prof: "",
      lvl: 0,
    }));
};
