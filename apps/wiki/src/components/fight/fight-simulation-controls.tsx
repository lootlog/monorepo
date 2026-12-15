import type { ReactNode } from "react";
import { Progress } from "@lootlog/ui/components/progress";
import { RunToolbar } from "@/components/common/run-toolbar";
import { t } from "@/i18n/messages";
import type { FightConditionValues } from "@/lib/fight/fight-conditions";
import { SIMULATION_RUN_OPTIONS } from "@/lib/fight/fight-run";
import { FightConditions } from "./fight-conditions";
import { FightSimulateButton } from "./fight-simulate-button";

type FightSimulationControlsProps = {
  conditions: FightConditionValues;
  onConditionsChange: (change: Partial<FightConditionValues>) => void;
  progress: number | null;
  status: ReactNode;
  canSimulate: boolean;
  onSimulate: () => void;
  onCancel: () => void;
  children?: ReactNode;
};

export function FightSimulationControls({
  conditions,
  onConditionsChange,
  progress,
  status,
  canSimulate,
  onSimulate,
  onCancel,
  children,
}: FightSimulationControlsProps) {
  const isRunning = progress !== null;

  return (
    <RunToolbar ariaLabel={t("fightPage.controls")} status={status}>
      {isRunning ? (
        <Progress
          value={Math.round(progress * 100)}
          aria-label={t("fightPage.progress")}
          className="w-24"
        />
      ) : null}
      {children}
      <FightConditions
        runOptions={SIMULATION_RUN_OPTIONS}
        runsLabel={t("fightPage.runsLabel")}
        runsHint={t("fightPage.conditions.runsHint")}
        conditions={conditions}
        onChange={onConditionsChange}
        disabled={isRunning}
      />
      <FightSimulateButton
        isRunning={isRunning}
        canSimulate={canSimulate}
        onSimulate={onSimulate}
        onCancel={onCancel}
      />
    </RunToolbar>
  );
}
