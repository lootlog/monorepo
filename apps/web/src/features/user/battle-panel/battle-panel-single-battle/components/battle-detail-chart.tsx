import type { Battle } from "@/lib/api/battlelog-types";
import { BattleHpTimelineChart } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-chart";
import { BattleHpTimelineChartSkeleton } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-hp-timeline-chart-skeleton";
import type { BattleTimelineResponseDto } from "@lootlog/client/battlelog";

type BattleDetailChartProps = {
  characterId: string | null;
  warriors: Battle["warriors"] | undefined;
  selectedTurn: number | null;
  timeline: BattleTimelineResponseDto | undefined;
  onTurnSelect: (turn: number) => void;
};

export function BattleDetailChart({
  warriors,
  characterId,
  selectedTurn,
  timeline,
  onTurnSelect,
}: BattleDetailChartProps) {
  if (!timeline || !warriors) {
    return <BattleHpTimelineChartSkeleton />;
  }

  return (
    <BattleHpTimelineChart
      battleId={timeline.battleId}
      timeline={timeline.timeline}
      warriors={warriors}
      characterId={characterId}
      selectedTurn={selectedTurn}
      onTurnSelect={onTurnSelect}
    />
  );
}
