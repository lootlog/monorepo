import type { ReactNode } from "react";
import { Square, Swords } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { Progress } from "@lootlog/ui/components/progress";
import { t } from "@/i18n/messages";
import type { FightStarter } from "@/lib/fight/fight-run";
import { FightConditions } from "./fight-conditions";

type FightSimulationControlsProps = {
  runs: number;
  onRunsChange: (runs: number) => void;
  levelAdvantage: boolean;
  onLevelAdvantageChange: (levelAdvantage: boolean) => void;
  starter: FightStarter;
  onStarterChange: (starter: FightStarter) => void;
  progress: number | null;
  isLearning: boolean;
  canSimulate: boolean;
  onSimulate: () => void;
  onCancel: () => void;
  share: ReactNode;
};

export function FightSimulationControls({
  runs,
  onRunsChange,
  levelAdvantage,
  onLevelAdvantageChange,
  starter,
  onStarterChange,
  progress,
  isLearning,
  canSimulate,
  onSimulate,
  onCancel,
  share,
}: FightSimulationControlsProps) {
  const isRunning = progress !== null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <FightConditions
        runs={runs}
        onRunsChange={onRunsChange}
        levelAdvantage={levelAdvantage}
        onLevelAdvantageChange={onLevelAdvantageChange}
        starter={starter}
        onStarterChange={onStarterChange}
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
        {isRunning ? (
          <Button
            size="sm"
            variant="outline"
            className="max-sm:flex-1"
            onClick={onCancel}
          >
            <Square aria-hidden="true" />
            {t("fightPage.cancel")}
          </Button>
        ) : (
          <Button
            size="sm"
            className="max-sm:flex-1"
            onClick={onSimulate}
            disabled={!canSimulate}
          >
            <Swords aria-hidden="true" />
            {t("fightPage.simulate")}
          </Button>
        )}
      </div>
    </div>
  );
}
