import type { BattleDetailPanel } from "./battle-detail-panel.store";

type BattleDetailPanelSlot = "page" | "center" | "rail";

export const getBattleDetailPanels = ({
  isWide,
  isDuel,
  hasOverviewRail,
  hasRecentBattles,
}: {
  isWide: boolean;
  isDuel: boolean;
  hasOverviewRail: boolean;
  hasRecentBattles: boolean;
}) => {
  const recentPanels: BattleDetailPanel[] = hasRecentBattles ? ["recent"] : [];
  const railSlot: BattleDetailPanelSlot = isDuel ? "rail" : "center";
  const panelSlot: BattleDetailPanelSlot = isWide ? railSlot : "page";

  const slotPanels: Record<BattleDetailPanelSlot, BattleDetailPanel[]> = {
    page: ["log", "summary", "stats", ...recentPanels],
    center: ["log", "stats", ...recentPanels],
    rail: ["stats", ...recentPanels],
  };

  return {
    panelSlot,
    panels: slotPanels[panelSlot],
    hasRail: !hasOverviewRail || panelSlot === "rail",
  };
};
