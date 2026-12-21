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
  return (
    <BattlePanelPvpWarriorSummary
      warrior={{
        name: record.opponentName,
        lvl: record.opponentLvl,
        prof: record.opponentProf,
        icon: record.opponentIcon,
      }}
      className={className}
    />
  );
}
