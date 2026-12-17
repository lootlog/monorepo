import type {
  BattlesControllerGetDashboardBattlesParams,
  BattlesControllerGetHeadToHeadParams,
  BattlesControllerGetPlayerVsPlayerBattlesParams,
} from "@lootlog/client/battlelog";
import type {
  battlePanelAbyssSeasonSearchParams,
  battlePanelBattlesSearchParams,
  battlePanelHeadToHeadSearchParams,
  battlePanelPlayerVsPlayerSearchParams,
} from "./battle-panel-search";

export const BATTLE_PANEL_PAGE_SIZE = 20;

export const buildDashboardBattlesParams = (
  search: ReturnType<typeof battlePanelBattlesSearchParams.read>,
): BattlesControllerGetDashboardBattlesParams => ({
  cursor: search.cursor,
  size: BATTLE_PANEL_PAGE_SIZE,
  includeTotal: true,
  world: search.world,
  type: search.type,
  search: search.search,
  result: search.result,
  ph: search.ph,
  matchmaking: search.matchmaking,
  characterId: search.characterId,
  startDate: search.startDate,
  endDate: search.endDate,
  minLevel: search.minLevel,
  maxLevel: search.maxLevel,
});

export const buildAbyssSeasonBattlesParams = (
  search: ReturnType<typeof battlePanelAbyssSeasonSearchParams.read>,
  characterId: string | undefined,
  season: { startedAt: string; endedAt: string } | undefined,
): BattlesControllerGetDashboardBattlesParams => ({
  cursor: search.cursor,
  size: BATTLE_PANEL_PAGE_SIZE,
  includeTotal: true,
  matchmaking: true,
  characterId: characterId ? [characterId] : undefined,
  startDate: season?.startedAt,
  endDate: season?.endedAt,
});

export const buildHeadToHeadParams = (
  search: ReturnType<typeof battlePanelHeadToHeadSearchParams.read>,
  scope: {
    characterId: string | undefined;
    matchmaking: boolean;
    showPhFilter: boolean;
    season?: { startDate: string; endDate: string };
  },
): BattlesControllerGetHeadToHeadParams => ({
  cursor: search.cursor,
  size: BATTLE_PANEL_PAGE_SIZE,
  sortBy: search.sortBy,
  sortOrder: search.sortOrder,
  characterId: scope.characterId,
  period: scope.season ? "all" : search.period,
  startDate: scope.season?.startDate ?? search.startDate,
  endDate: scope.season?.endDate ?? search.endDate,
  search: search.search,
  minLevel: search.minLevel,
  maxLevel: search.maxLevel,
  ph: scope.showPhFilter ? search.ph : undefined,
  matchmaking: scope.matchmaking,
  includeTotal: true,
});

export const buildPlayerVsPlayerParams = (
  search: ReturnType<typeof battlePanelPlayerVsPlayerSearchParams.read>,
  ids: { characterId: string | undefined; opponentId: string },
): BattlesControllerGetPlayerVsPlayerBattlesParams => ({
  cursor: search.cursor,
  size: BATTLE_PANEL_PAGE_SIZE,
  characterId: ids.characterId,
  opponentId: ids.opponentId,
  period: search.period,
  startDate: search.startDate,
  endDate: search.endDate,
  minLevel: search.minLevel,
  maxLevel: search.maxLevel,
  ph: search.ph,
  matchmaking: search.matchmaking,
  includeTotal: true,
});
