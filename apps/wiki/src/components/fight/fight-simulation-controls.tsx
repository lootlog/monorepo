import type { ReactNode } from "react";
import { Progress } from "@lootlog/ui/components/progress";
import { t } from "@/i18n/messages";
import type { FightConditionValues } from "@/lib/fight/fight-conditions";
import { FightConditions } from "./fight-conditions";
import { FightSimulateButton } from "./fight-simulate-button";

type FightSimulationControlsProps = {
  conditions: FightConditionValues;
  onConditionsChange: (change: Partial<FightConditionValues>) => void;
  progress: number | null;
  isLearning: boolean;
  canSimulate: boolean;
  onSimulate: () => void;
  onCancel: () => void;
  share: ReactNode;
};

export function FightSimulationControls({
  conditions,
  onConditionsChange,
  progress,
  isLearning,
  canSimulate,
  onSimulate,
  onCancel,
  share,
}: FightSimulationControlsProps) {
  const isRunning = progress !== null;

  return (
    <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
      <FightConditions
        conditions={conditions}
        onChange={onConditionsChange}
        disabled={isRunning}
      />
      {share}
      <div className="ml-auto flex items-center gap-2 max-sm:w-full">
        {isLearning ? (
          <span aria-live="polite" className="text-xs text-muted-foreground">
            {t("fightPage.learning")}
          </span>
        ) : null}
        {isRunning ? (
          <Progress
            value={Math.round(progress * 100)}
            aria-label={t("fightPage.progress")}
            className="w-24"
          />
        ) : null}
        <FightSimulateButton
          isRunning={isRunning}
          canSimulate={canSimulate}
          onSimulate={onSimulate}
          onCancel={onCancel}
          className="max-sm:flex-1"
        />
      </div>
    </div>
  );
}
