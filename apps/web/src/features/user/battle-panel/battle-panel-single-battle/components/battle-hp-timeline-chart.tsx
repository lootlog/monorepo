import { useBattleHpTimelineSettingsStore } from "./battle-hp-timeline-settings.store";
import type { Battle } from "@/lib/api/battlelog-types";
import { ListGroupHeading } from "@lootlog/ui/components/list-group-heading";
import {
  LIST_BAND_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { BattleTimelineResponseDto } from "@lootlog/client/battlelog";
import { BattleHpTimelineDialog } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-dialog";
import { getBattleHpTimelineEventLayerCounts } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-event-markers";
import { BattleHpTimelineLegendPopover } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-legend-popover";
import {
  buildLegendaryBonusMarkerGroups,
  getLegendaryBonusLegendItems,
} from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-legendary-markers";
import { BattleHpTimelinePlot } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-plot";
import { BATTLE_HP_TIMELINE_PLOT_HEIGHT_CLASS_NAME } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-settings.store";
import {
  buildBattleHpTimelineGroupTeams,
  getDefaultBattleHpTimelineGroupSelection,
  isBattleHpTimelineGroupBattle,
  type BattleHpTimelineGroupSelection,
} from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-group-series";
import { BattleHpTimelineWarriorPicker } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-warrior-picker";
import { useBattleHpTimelineTeamLabel } from "@/features/user/battle-panel/battle-panel-single-battle/components/use-battle-hp-timeline-team-label";
import { cn } from "cn";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

type BattleHpTimelineChartProps = {
  battleId: string;
  timeline: BattleTimelineResponseDto["timeline"];
  warriors: Battle["warriors"];
  characterId: string | null;
  selectedTurn: number | null;
  onTurnSelect: (turn: number) => void;
};

type BattleHpTimelineCustomGroupSelection = {
  battleId: string;
  selection: BattleHpTimelineGroupSelection;
};

export function BattleHpTimelineChart({
  battleId,
  timeline,
  warriors,
  characterId,
  selectedTurn,
  onTurnSelect,
}: BattleHpTimelineChartProps) {
  const { t } = useTranslation();
  const headingId = useId();

  const config = useBattleHpTimelineSettingsStore((state) => state.layers);

  const setLayerVisibility = useBattleHpTimelineSettingsStore(
    (state) => state.setLayerVisibility,
  );

  const resetLayers = useBattleHpTimelineSettingsStore(
    (state) => state.resetLayers,
  );

  const [customGroupSelection, setCustomGroupSelection] =
    useState<BattleHpTimelineCustomGroupSelection | null>(null);

  const getTeamLabel = useBattleHpTimelineTeamLabel(warriors, characterId);
  const isGroupBattle = isBattleHpTimelineGroupBattle(warriors);

  const groupSelection = isGroupBattle
    ? customGroupSelection?.battleId === battleId
      ? customGroupSelection.selection
      : getDefaultBattleHpTimelineGroupSelection(warriors, characterId)
    : null;

  const warriorPicker =
    groupSelection === null ? null : (
      <BattleHpTimelineWarriorPicker
        teams={buildBattleHpTimelineGroupTeams(warriors, characterId)}
        selection={groupSelection}
        getTeamLabel={getTeamLabel}
        onSelectionChange={(selection) =>
          setCustomGroupSelection({ battleId, selection })
        }
        onReset={() => setCustomGroupSelection(null)}
      />
    );

  const layerCounts = getBattleHpTimelineEventLayerCounts(timeline, warriors);

  const legendaryMarkerGroups = config.legendary
    ? buildLegendaryBonusMarkerGroups(timeline, warriors)
    : [];

  const legendaryLegendItems = getLegendaryBonusLegendItems(
    legendaryMarkerGroups,
  );

  return (
    <section aria-labelledby={headingId}>
      <ListGroupHeading
        id={headingId}
        className={LIST_BAND_HEADING_CLASS}
        trailing={
          <div className="flex items-center gap-1">
            {warriorPicker}
            <BattleHpTimelineLegendPopover
              config={config}
              layerCounts={layerCounts}
              legendaryItems={legendaryLegendItems}
            />
            <BattleHpTimelineDialog
              timeline={timeline}
              warriors={warriors}
              characterId={characterId}
              groupSelection={groupSelection}
              warriorPicker={warriorPicker}
              config={config}
              selectedTurn={selectedTurn}
              onLayerVisibilityChange={setLayerVisibility}
              onResetLayers={resetLayers}
              onTurnSelect={onTurnSelect}
            />
          </div>
        }
      >
        {t("battlePanel.single.chart.title")}
      </ListGroupHeading>
      <div className={cn("py-3", LIST_TILE_INSET_CLASS)}>
        <BattleHpTimelinePlot
          timeline={timeline}
          warriors={warriors}
          characterId={characterId}
          groupSelection={groupSelection}
          layers={config}
          selectedTurn={selectedTurn}
          compact
          className={BATTLE_HP_TIMELINE_PLOT_HEIGHT_CLASS_NAME}
          onTurnSelect={onTurnSelect}
        />
      </div>
    </section>
  );
}
