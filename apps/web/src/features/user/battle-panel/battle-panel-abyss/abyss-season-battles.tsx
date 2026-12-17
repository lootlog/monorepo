import { BattlesList } from "@/features/user/battle-panel/battle-panel-battles-list/components/battles-list";
import {
  battlePanelAbyssSeasonSearchParams,
  getBattlePanelCursorPaginationForCursor,
  getBattlePanelPageIndex,
  resetBattlePanelCursorPagination,
} from "@/features/user/battle-panel/battle-panel-search";
import { useResetRejectedBattlePanelCursor } from "@/features/user/battle-panel/components/use-reset-rejected-battle-panel-cursor";
import { useBattlesControllerGetDashboardBattles } from "@lootlog/client/battlelog";
import { useSearchParamsState } from "@/lib/router/search-params";
import { useTranslation } from "react-i18next";
import { useAbyssSeason } from "./use-abyss-season";
import {
  BATTLE_PANEL_PAGE_SIZE,
  buildAbyssSeasonBattlesParams,
} from "@/features/user/battle-panel/battle-panel-request-params";

export function AbyssSeasonBattles() {
  const { t } = useTranslation();
  const { characterId, season } = useAbyssSeason();

  const [queryState, setQueryState] = useSearchParamsState(
    battlePanelAbyssSeasonSearchParams,
  );

  const params = buildAbyssSeasonBattlesParams(queryState, characterId, season);

  const {
    data: battlesResponse,
    error,
    isError,
    isFetching,
    isLoading,
    isPlaceholderData: isRefreshing,
    refetch,
  } = useBattlesControllerGetDashboardBattles(params, {
    query: { enabled: Boolean(characterId && season) },
  });

  useResetRejectedBattlePanelCursor({
    cursor: queryState.cursor,
    error,
    reset: () => setQueryState(resetBattlePanelCursorPagination()),
  });

  return (
    <BattlesList
      battlesResponse={battlesResponse}
      clearFiltersLabel={t("battlePanel.filters.clear")}
      params={params}
      onCursorChange={(cursor) =>
        setQueryState(
          getBattlePanelCursorPaginationForCursor({
            currentPage: queryState.page,
            nextCursor: battlesResponse?.pagination.nextCursor,
            previousCursor: battlesResponse?.pagination.previousCursor,
            targetCursor: cursor,
          }),
        )
      }
      pageIndex={getBattlePanelPageIndex(queryState.page)}
      pageSize={BATTLE_PANEL_PAGE_SIZE}
      showPagination
      isLoading={isLoading}
      isRefreshing={isRefreshing}
      hasError={isError}
      isRetrying={isFetching}
      onRetry={() => void refetch()}
      enableScrollToTop
    />
  );
}
