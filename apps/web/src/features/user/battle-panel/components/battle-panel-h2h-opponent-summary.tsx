import { BattlePanelPvpWarriorSummary } from "@/features/user/battle-panel/components/battle-panel-pvp-warrior-summary";
import type { HeadToHeadRecord } from "@/lib/api/battlelog-types";

type BattlePanelH2hOpponentSummaryProps = {
  className?: string;
  record: HeadToHeadRecord;
};

export function BattlePanelH2hOpponentSummary({
  className,
  record,
}: BattlePanelH2hOpponentSummaryProps) {
  const opponent = record.lastBattleOpponentWarrior;

  return (
    <BattlePanelPvpWarriorSummary
      warrior={{
        name: opponent?.name ?? record.opponentName,
        lvl: opponent?.lvl ?? record.opponentLvl,
        prof: opponent?.prof ?? record.opponentProf,
        icon: opponent?.icon ?? record.opponentIcon,
      }}
      className={className}
    />
  );
}
