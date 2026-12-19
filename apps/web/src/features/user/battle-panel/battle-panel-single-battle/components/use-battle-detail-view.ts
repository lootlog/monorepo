import { STAT_CATEGORIES } from "@lootlog/battle-ui/lib/battle-stat-definitions";
import { battlePanelSingleBattleSearchParams } from "@/features/user/battle-panel/battle-panel-search";
import { useBattleDetailPanelStore } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-panel.store";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { getBattleDetailPanels } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-panels";
import { BATTLE_DETAIL_OVERVIEW_RAIL_MEDIA_QUERY } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-layout";
import {
  getBattleLogScrollActiveTurn,
  type BattleLogTurnPosition,
} from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-log-scroll-active-turn";
import { getBattlePanelSelectedTurn } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-panel-single-battle-state";
import { useStatsCustomization } from "@/hooks/use-stats-customization";
import {
  getPageScroller,
  useDocumentScrollListener,
  usePageScrollsDocument,
} from "@lootlog/ui/hooks/use-page-scroll";
import type { Battle, RawBattle } from "@/lib/api/battlelog-types";
import type { BattleTimelineResponseDto } from "@lootlog/client/battlelog";
import { useSearchParamsState } from "@/lib/router/search-params";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMediaQuery } from "usehooks-ts";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { Schema } from "effect";

const HIDE_ZERO_STATS_STORAGE_KEY = "lootlog-battle-hide-zero-stats-v1";

const SCROLL_AREA_VIEWPORT_SELECTOR = '[data-slot="scroll-area-viewport"]';

export type BattleDetailViewProps = {
  battle: Battle | undefined;
  battleId: string;
  isTimelinePending: boolean;
  isTimelineUnavailable: boolean;
  rawBattle: RawBattle | undefined;
  sideContent?: ReactNode;
  timeline: BattleTimelineResponseDto | undefined;
};

export function useBattleDetailView({
  battle,
  battleId,
  isTimelinePending,
  sideContent,
  timeline,
}: BattleDetailViewProps) {
  const [{ turn: requestedSearchTurn = null }, setQueryState] =
    useSearchParamsState(battlePanelSingleBattleSearchParams);

  const [hideZeros, setHideZeros] = useLocalStorage(
    HIDE_ZERO_STATS_STORAGE_KEY,
    true,
    Schema.Boolean,
  );

  const [selectedTurn, setSelectedTurn] = useState(requestedSearchTurn);
  const [scrollTargetTurn, setScrollTargetTurn] = useState(requestedSearchTurn);

  const [scrollTargetRequestId, setScrollTargetRequestId] = useState(
    requestedSearchTurn === null ? 0 : 1,
  );

  const activePanel = useBattleDetailPanelStore((state) => state.activePanel);

  const setActivePanel = useBattleDetailPanelStore(
    (state) => state.setActivePanel,
  );

  const isWide = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);

  const [syncedView, setSyncedView] = useState({
    battleId,
    requestedTurn: requestedSearchTurn,
    isWide,
  });

  if (
    syncedView.battleId !== battleId ||
    syncedView.requestedTurn !== requestedSearchTurn ||
    syncedView.isWide !== isWide
  ) {
    const requestedTurn = requestedSearchTurn;

    setSyncedView({ battleId, requestedTurn, isWide });

    if (syncedView.battleId !== battleId) {
      setSelectedTurn(requestedTurn);
      setScrollTargetTurn(requestedTurn);
      setScrollTargetRequestId(requestedTurn === null ? 0 : 1);
    } else if (
      syncedView.requestedTurn !== requestedTurn &&
      requestedTurn !== null
    ) {
      setSelectedTurn(requestedTurn);
      setScrollTargetTurn(requestedTurn);
      setScrollTargetRequestId(scrollTargetRequestId + 1);
    } else if (syncedView.isWide !== isWide && selectedTurn !== null) {
      setScrollTargetTurn(selectedTurn);
      setScrollTargetRequestId(scrollTargetRequestId + 1);
    }
  }

  const hasOverviewRail = useMediaQuery(
    BATTLE_DETAIL_OVERVIEW_RAIL_MEDIA_QUERY,
  );

  const scrollsDocument = usePageScrollsDocument();
  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const logViewportRef = useRef<HTMLDivElement>(null);
  const railViewportRef = useRef<HTMLDivElement>(null);
  const logScrollViewportRef = isWide ? logViewportRef : scrollViewportRef;

  const battleLogWrapperRef = useRef<HTMLDivElement>(null);
  const scrollAnimationFrameRef = useRef<number | null>(null);

  const statsCustomization = useStatsCustomization(STAT_CATEGORIES);

  const timelineTurns = timeline?.timeline ?? [];
  const hasTimeline = timelineTurns.length > 0;

  const { panelSlot, panels, hasRail } = getBattleDetailPanels({
    isWide,
    isDuel: battle === undefined || battle.type === "1v1",
    hasOverviewRail,
    hasRecentBattles: Boolean(sideContent),
  });

  const visiblePanel = panels.includes(activePanel)
    ? activePanel
    : (panels[0] ?? "log");

  const selectedTurnNumber = getBattlePanelSelectedTurn({
    availableTurns: timelineTurns.map((turn) => turn.turn),
    requestedTurn: requestedSearchTurn,
    selectedTurn,
  });

  const cancelScrollAnimationFrame = () => {
    if (
      scrollAnimationFrameRef.current === null ||
      scrollAnimationFrameRef.current === undefined
    ) {
      return;
    }

    cancelAnimationFrame(scrollAnimationFrameRef.current);
    scrollAnimationFrameRef.current = null;
  };

  const scrollPageToTop = useEffectEvent(() =>
    getPageScroller(scrollViewportRef.current, scrollsDocument)?.scrollTo({
      top: 0,
      left: 0,
    }),
  );

  const getRecentPanelViewport = useEffectEvent(() =>
    panelSlot === "center" ? logViewportRef.current : railViewportRef.current,
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- scrolls the page and panel viewports back to the top when another battle opens
  useLayoutEffect(() => {
    cancelScrollAnimationFrame();

    const keptViewport =
      useBattleDetailPanelStore.getState().activePanel === "recent"
        ? getRecentPanelViewport()
        : null;

    scrollPageToTop();
    scrollViewportRef.current
      ?.querySelectorAll<HTMLElement>(SCROLL_AREA_VIEWPORT_SELECTOR)
      .forEach((scrollViewport) => {
        if (scrollViewport === keptViewport) return;

        scrollViewport.scrollTo({
          top: 0,
          left: 0,
        });
      });
  }, [battleId]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- cancels the pending scroll-tracking animation frame on unmount
  useEffect(() => cancelScrollAnimationFrame, []);

  const hasChartSlot = isTimelinePending || hasTimeline;

  const handleTurnSelect = (turn: number) => {
    cancelScrollAnimationFrame();

    setSelectedTurn(turn);
    setScrollTargetTurn(turn);
    setScrollTargetRequestId((requestId) => requestId + 1);
    setQueryState({ turn });

    if (panels.includes("log")) setActivePanel("log");
  };

  const handleTurnFocus = (turn: number) => {
    setSelectedTurn(turn);
    setScrollTargetTurn(null);
  };

  const handleSelectedTurnScrollComplete = (turn: number) => {
    setScrollTargetTurn((currentTurn) =>
      currentTurn === turn ? null : currentTurn,
    );
  };

  const updateSelectedTurnFromScroll = () => {
    scrollAnimationFrameRef.current = null;

    if (scrollTargetTurn !== null) {
      return;
    }

    const scroller = getPageScroller(
      logScrollViewportRef.current,
      scrollsDocument,
    );

    if (!battleLogWrapperRef.current || !scroller) {
      return;
    }

    const visibleBand = scroller.getVisibleBand();

    const toolbarRect = battleLogWrapperRef.current
      .querySelector("[data-battle-log-toolbar]")
      ?.getBoundingClientRect();

    const occlusionBottom =
      toolbarRect &&
      toolbarRect.bottom > visibleBand.top &&
      toolbarRect.top < visibleBand.bottom
        ? toolbarRect.bottom
        : null;

    const turnPositions: BattleLogTurnPosition[] = Array.from(
      battleLogWrapperRef.current.querySelectorAll<HTMLElement>(
        "[data-battle-turn]",
      ),
    ).flatMap((turnElement) => {
      const turn = Number.parseInt(turnElement.dataset.battleTurn ?? "", 10);

      if (Number.isNaN(turn)) {
        return [];
      }

      const turnRect = turnElement.getBoundingClientRect();

      return [
        {
          turn,
          top: turnRect.top,
          bottom: turnRect.bottom,
        },
      ];
    });

    const activeTurn = getBattleLogScrollActiveTurn({
      turnPositions,
      viewportTop: visibleBand.top,
      viewportBottom: visibleBand.bottom,
      occlusionBottom,
    });

    if (activeTurn === null || activeTurn === undefined) {
      return;
    }

    setSelectedTurn(activeTurn);
    setScrollTargetTurn(null);
  };

  const handleBattleScroll = () => {
    if (
      scrollAnimationFrameRef.current !== null &&
      scrollAnimationFrameRef.current !== undefined
    ) {
      return;
    }

    scrollAnimationFrameRef.current = requestAnimationFrame(
      updateSelectedTurnFromScroll,
    );
  };

  useDocumentScrollListener(handleBattleScroll);

  return {
    scrollViewportRef,
    logViewportRef,
    railViewportRef,
    logScrollViewportRef,
    handleBattleScroll,
    shouldRenderTimelineSlot: hasChartSlot,
    hasTimeline,
    selectedTurnNumber,
    handleTurnSelect,
    isWide,
    hasOverviewRail,
    hasRail,
    panelSlot,
    panels,
    visiblePanel,
    setActivePanel,
    statsCustomization,
    setHideZeros,
    hideZeros,
    battleLogWrapperRef,
    scrollTargetTurn,
    scrollTargetRequestId,
    handleSelectedTurnScrollComplete,
    handleTurnFocus,
  };
}
