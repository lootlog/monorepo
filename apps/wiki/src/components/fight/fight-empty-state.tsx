import { Swords } from "lucide-react";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import type { FightBlocker } from "@/hooks/use-fighter-profile";
import { t } from "@/i18n/messages";
import { FightRunning } from "./fight-running";
import { fightSetupStatus } from "./fight-setup-status";
import { FightSimulateButton } from "./fight-simulate-button";

type FightEmptyStateProps = {
  blocker: FightBlocker | null;
  progress: number | null;
  runs: number;
  isLearning: boolean;
  onSimulate: () => void;
  onCancel: () => void;
};

export function FightEmptyState({
  blocker,
  progress,
  runs,
  isLearning,
  onSimulate,
  onCancel,
}: FightEmptyStateProps) {
  const action = (
    <FightSimulateButton
      isRunning={progress !== null}
      canSimulate
      onSimulate={onSimulate}
      onCancel={onCancel}
    />
  );

  return progress === null ? (
    <EmptyState
      icon={Swords}
      title={t("fightPage.emptyTitle")}
      description={fightSetupStatus(blocker, progress)}
      action={blocker === null ? action : null}
    />
  ) : (
    <FightRunning
      progress={progress}
      runs={runs}
      isLearning={isLearning}
      action={action}
    />
  );
}
