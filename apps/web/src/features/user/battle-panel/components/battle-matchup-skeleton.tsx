import { BattlePanelWarriorSkeleton } from "./battle-panel-warrior-skeleton";
import { BattleMatchup } from "./battle-matchup";

export function BattleMatchupSkeleton() {
  return (
    <BattleMatchup
      team={<BattlePanelWarriorSkeleton />}
      opponents={<BattlePanelWarriorSkeleton />}
    />
  );
}
