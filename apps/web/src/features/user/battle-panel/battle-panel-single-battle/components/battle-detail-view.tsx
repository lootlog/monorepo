import "./battle-detail.css";
import { BattleDetailWideLayout } from "./battle-detail-wide-layout";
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
  BATTLE_DETAIL_COLUMNS_CLASS_NAME,
  BATTLE_DETAIL_CONTENT_CLASS_NAME,
  BATTLE_DETAIL_PANELS_UNDER_TABS_CLASS_NAME,
} from "./battle-detail-layout";
import { BattleDetailLog } from "./battle-detail-log";
import type { ReplayRetry } from "./replay-retry";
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
  replayPending: boolean;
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
  replayPending,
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

  const detailActions =
    battle && (replayPending || rawBattle?.events.length) ? (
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
      warriors={battle?.warriors}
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
      <div
        data-slot="battle-detail"
        className={BATTLE_DETAIL_CONTENT_CLASS_NAME}
      >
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
          <BattleDetailWideLayout
            view={{
              hasOverviewRail,
              hasRail,
              panelSlot,
              logViewportRef,
              railViewportRef,
              handleBattleScroll,
            }}
            teams={teams}
            summary={summary}
            chart={chart}
            log={log}
            tabbedPanels={tabbedPanels}
          />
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
