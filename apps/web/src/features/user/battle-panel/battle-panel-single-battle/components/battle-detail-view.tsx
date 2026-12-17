import { BattleMetadata } from "@/components/battle/battle-metadata";
import { BattleTeamsOverview } from "@/components/battle/battle-teams-overview";
import { DetailBar } from "@/components/common/detail-bar";
import { MARGONEM_CDN_CHARACTERS_URL } from "@lootlog/domain/margonem-cdn";
import { BattleDetailChart } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-chart";
import { BattleDetailStatsPanel } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-stats-panel";
import { BattleDetailPanelTabs } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-panel-tabs";
import type { Battle } from "@/lib/api/battlelog-types";
import { getBattleLabel } from "@/lib/battle/battle-route-label";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { cn } from "cn";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  BATTLE_DETAIL_CENTER_CLASS_NAME,
  BATTLE_DETAIL_COLUMNS_CLASS_NAME,
  BATTLE_DETAIL_CONTENT_CLASS_NAME,
  BATTLE_DETAIL_LOG_SCROLLER_CLASS_NAME,
  BATTLE_DETAIL_OVERVIEW_RAIL_CLASS_NAME,
  BATTLE_DETAIL_PANELS_UNDER_TABS_CLASS_NAME,
  BATTLE_DETAIL_RAIL_CLASS_NAME,
  getBattleDetailGridClassName,
} from "./battle-detail-layout";
import { BattleDetailLog, type ReplayRetry } from "./battle-detail-log";
import { BattleDetailSummary } from "./battle-detail-summary";
import { BattleReplayDialog } from "../replay/battle-replay-dialog";
import {
  useBattleDetailView,
  type BattleDetailViewProps,
} from "./use-battle-detail-view";

const getScrollToTurnRequestId = (
  scrollTargetTurn: number | null,
  selectedTurnNumber: number | null,
  requestId: number,
) => {
  if (scrollTargetTurn === null || scrollTargetTurn !== selectedTurnNumber) {
    return 0;
  }

  return requestId;
};

const getBattleCharacterId = (battle: Battle | undefined) =>
  battle?.characterId ?? null;

type BattleDetailViewLayoutProps = BattleDetailViewProps & {
  actions?: ReactNode;
  replayRetry?: ReplayRetry;
  showVisibility?: boolean;
};

export function BattleDetailView({
  actions,
  battle,
  battleId,
  isTimelinePending,
  isTimelineUnavailable,
  rawBattle,
  replayRetry,
  showVisibility = false,
  sideContent,
  timeline,
}: BattleDetailViewLayoutProps) {
  const { t } = useTranslation();

  const {
    scrollViewportRef,
    logViewportRef,
    railViewportRef,
    logScrollViewportRef,
    handleBattleScroll,
    shouldRenderTimelineSlot,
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
  } = useBattleDetailView({
    battle,
    battleId,
    isTimelinePending,
    isTimelineUnavailable,
    rawBattle,
    sideContent,
    timeline,
  });

  const hasReplayData = Boolean(
    battle && rawBattle && rawBattle.events.length > 0,
  );

  const detailActions =
    hasReplayData && battle && rawBattle ? (
      <>
        <BattleReplayDialog
          key={battle.id}
          battle={battle}
          rawBattle={rawBattle}
        />
        {actions}
      </>
    ) : (
      actions
    );

  const teams = battle ? (
    <BattleTeamsOverview
      battle={battle}
      cdnBaseUrl={MARGONEM_CDN_CHARACTERS_URL}
    />
  ) : null;

  const summary = battle ? <BattleDetailSummary battle={battle} /> : null;

  const stats = battle ? (
    <BattleDetailStatsPanel
      battle={battle}
      hideZeros={hideZeros}
      setHideZeros={setHideZeros}
      statsCustomization={statsCustomization}
    />
  ) : null;

  const chart = shouldRenderTimelineSlot ? (
    <BattleDetailChart
      characterId={getBattleCharacterId(battle)}
      selectedTurn={selectedTurnNumber}
      timeline={hasTimeline ? timeline : undefined}
      onTurnSelect={handleTurnSelect}
    />
  ) : null;

  const log = (
    <BattleDetailLog
      battle={battle}
      battleId={battleId}
      hideHeading={panels.includes("log")}
      isUnavailable={isTimelineUnavailable}
      rawBattle={rawBattle}
      replayRetry={replayRetry}
      scrollToSelectedTurnRequestId={getScrollToTurnRequestId(
        scrollTargetTurn,
        selectedTurnNumber,
        scrollTargetRequestId,
      )}
      scrollViewportRef={logScrollViewportRef}
      selectedTurn={selectedTurnNumber}
      wrapperRef={battleLogWrapperRef}
      onListScroll={handleBattleScroll}
      onSelectedTurnScrollComplete={handleSelectedTurnScrollComplete}
      onTurnFocus={handleTurnFocus}
      onTurnSelect={handleTurnSelect}
    />
  );

  const panelContent = {
    log,
    summary,
    stats,
    recent: sideContent,
  }[visiblePanel];

  const tabbedPanels =
    panels.length > 1 ? (
      <div className={BATTLE_DETAIL_PANELS_UNDER_TABS_CLASS_NAME}>
        <BattleDetailPanelTabs
          activePanel={visiblePanel}
          panels={panels}
          onActivePanelChange={setActivePanel}
        />
        {panelContent}
      </div>
    ) : (
      panelContent
    );

  return (
    <ScrollArea
      data-under-top-bar
      ref={scrollViewportRef}
      className="h-full min-h-0"
      onScroll={handleBattleScroll}
    >
      <div className={BATTLE_DETAIL_CONTENT_CLASS_NAME}>
        <h1 className="sr-only">{getBattleLabel(battle, battleId, t)}</h1>
        {battle ? (
          <DetailBar
            meta={
              <BattleMetadata battle={battle} showVisibility={showVisibility} />
            }
            actions={detailActions}
          />
        ) : null}

        {isWide ? (
          <div
            className={getBattleDetailGridClassName({
              hasOverviewRail,
              hasRail,
            })}
          >
            {hasOverviewRail ? (
              <ScrollArea className={BATTLE_DETAIL_OVERVIEW_RAIL_CLASS_NAME}>
                {teams}
                {summary}
              </ScrollArea>
            ) : null}
            <div className={BATTLE_DETAIL_CENTER_CLASS_NAME}>
              {chart}
              <ScrollArea
                ref={logViewportRef}
                className={BATTLE_DETAIL_LOG_SCROLLER_CLASS_NAME}
                onScroll={handleBattleScroll}
              >
                {panelSlot === "center" ? tabbedPanels : log}
              </ScrollArea>
            </div>
            {hasRail ? (
              <ScrollArea
                ref={railViewportRef}
                className={BATTLE_DETAIL_RAIL_CLASS_NAME}
              >
                {hasOverviewRail ? null : (
                  <>
                    {teams}
                    {summary}
                  </>
                )}
                {panelSlot === "rail" ? tabbedPanels : null}
              </ScrollArea>
            ) : null}
          </div>
        ) : (
          <div className={cn("@container", BATTLE_DETAIL_COLUMNS_CLASS_NAME)}>
            {teams}
            {chart}
            {tabbedPanels}
          </div>
        )}
      </div>
    </ScrollArea>
  );
}
