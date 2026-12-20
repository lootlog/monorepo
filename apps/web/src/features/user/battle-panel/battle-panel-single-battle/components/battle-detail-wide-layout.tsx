import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import type { ReactNode } from "react";
import {
  BATTLE_DETAIL_CENTER_CLASS_NAME,
  BATTLE_DETAIL_LOG_SCROLLER_CLASS_NAME,
  BATTLE_DETAIL_OVERVIEW_RAIL_CLASS_NAME,
  BATTLE_DETAIL_RAIL_CLASS_NAME,
  getBattleDetailGridClassName,
} from "./battle-detail-layout";
import type { useBattleDetailView } from "./use-battle-detail-view";

type BattleDetailWideLayoutProps = {
  view: Pick<
    ReturnType<typeof useBattleDetailView>,
    | "hasOverviewRail"
    | "hasRail"
    | "panelSlot"
    | "logViewportRef"
    | "railViewportRef"
    | "handleBattleScroll"
  >;
  teams: ReactNode;
  summary: ReactNode;
  chart: ReactNode;
  log: ReactNode;
  tabbedPanels: ReactNode;
};

export const BattleDetailWideLayout = ({
  view,
  teams,
  summary,
  chart,
  log,
  tabbedPanels,
}: BattleDetailWideLayoutProps) => {
  const {
    hasOverviewRail,
    hasRail,
    panelSlot,
    logViewportRef,
    railViewportRef,
    handleBattleScroll,
  } = view;

  return (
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
  );
};
