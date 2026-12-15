import { Swords } from "lucide-react";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import type { FightBlocker } from "@/hooks/use-fighter-profile";
import type { FightRunning as FightRunningState } from "@/lib/fight/fight-simulation-store";
import { t } from "@/i18n/messages";
import { FightRunning } from "./fight-running";
import { fightSetupStatus } from "./fight-setup-status";
import { FightSimulateButton } from "./fight-simulate-button";

type FightEmptyStateProps = {
  blocker: FightBlocker | null;
  running: FightRunningState | null;
  runs: number;
  isLearning: boolean;
  onSimulate: () => void;
  onCancel: () => void;
};

export function FightEmptyState({
  blocker,
  running,
  runs,
  isLearning,
  onSimulate,
  onCancel,
}: FightEmptyStateProps) {
  const action = (
    <FightSimulateButton
      isRunning={running !== null}
      canSimulate
      onSimulate={onSimulate}
      onCancel={onCancel}
    />
  );

  return running === null ? (
    <EmptyState
      icon={Swords}
      title={t("fightPage.emptyTitle")}
      description={fightSetupStatus(blocker, null)}
      action={blocker === null ? action : null}
    />
  ) : (
    <FightRunning
      running={running}
      runs={runs}
      isLearning={isLearning}
      action={action}
    />
  );
}
