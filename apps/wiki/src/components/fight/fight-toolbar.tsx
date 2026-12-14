import type { ReactNode } from "react";
import { Square, Swords } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { Progress } from "@lootlog/ui/components/progress";
import { TabsList, TabsTrigger } from "@lootlog/ui/components/tabs";
import { LabeledSwitch } from "@lootlog/ui/components/labeled-switch";
import { t } from "@/i18n/messages";
import {
  type FightStarter,
  SIMULATION_RUN_OPTIONS,
} from "@/lib/fight/fight-run";
import { FightRunsSelect } from "./fight-runs-select";
import { FightStarterSelect } from "./fight-starter-select";

type FightToolbarProps = {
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

export function FightToolbar({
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
}: FightToolbarProps) {
  const isRunning = progress !== null;

  return (
    <div className="sticky top-14 z-30 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-background px-4 py-1.5 md:-mx-6 md:px-6">
      <TabsList
        variant="underline"
        aria-label={t("fightPage.sections")}
        className="w-auto border-b-0"
      >
        <TabsTrigger value="analysis">{t("fightPage.analysisTab")}</TabsTrigger>
        <TabsTrigger value="mine">{t("fightPage.myTab")}</TabsTrigger>
        <TabsTrigger value="opponent">{t("fightPage.opponentTab")}</TabsTrigger>
      </TabsList>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <LabeledSwitch
          label={t("fightPage.levelAdvantage")}
          checked={levelAdvantage}
          onChange={onLevelAdvantageChange}
          disabled={isRunning}
        />
        <FightStarterSelect
          value={starter}
          onChange={onStarterChange}
          disabled={isRunning}
        />
        {share}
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
        <FightRunsSelect
          options={SIMULATION_RUN_OPTIONS}
          value={runs}
          onChange={onRunsChange}
          disabled={isRunning}
        />
        {isRunning ? (
          <Button size="sm" variant="outline" onClick={onCancel}>
            <Square aria-hidden="true" />
            {t("fightPage.cancel")}
          </Button>
        ) : (
          <Button size="sm" onClick={onSimulate} disabled={!canSimulate}>
            <Swords aria-hidden="true" />
            {t("fightPage.simulate")}
          </Button>
        )}
      </div>
    </div>
  );
}
