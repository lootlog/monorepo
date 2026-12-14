import { Swords } from "lucide-react";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import type { FightBlocker } from "@/hooks/use-fighter-profile";
import { t } from "@/i18n/messages";
import { fightSetupStatus } from "./fight-setup-status";
import { FightSimulateButton } from "./fight-simulate-button";

type FightEmptyStateProps = {
  blocker: FightBlocker | null;
  progress: number | null;
  onSimulate: () => void;
  onCancel: () => void;
};

export function FightEmptyState({
  blocker,
  progress,
  onSimulate,
  onCancel,
}: FightEmptyStateProps) {
  const isRunning = progress !== null;

  return (
    <EmptyState
      icon={Swords}
      title={t(isRunning ? "fightPage.runningTitle" : "fightPage.emptyTitle")}
      description={fightSetupStatus(blocker, progress)}
      action={
        isRunning || blocker === null ? (
          <FightSimulateButton
            isRunning={isRunning}
            canSimulate
            onSimulate={onSimulate}
            onCancel={onCancel}
          />
        ) : null
      }
    />
  );
}
