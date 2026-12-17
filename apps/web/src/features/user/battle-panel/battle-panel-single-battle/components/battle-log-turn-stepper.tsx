import { Button } from "@lootlog/ui/components/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

type BattleLogTurnStepperProps = {
  selectedTurn: number | null;
  totalTurns: number;
  onTurnSelect: (turn: number) => void;
};

export function BattleLogTurnStepper({
  selectedTurn,
  totalTurns,
  onTurnSelect,
}: BattleLogTurnStepperProps) {
  const { t } = useTranslation();
  const previousTurn = selectedTurn === null ? null : selectedTurn - 1;
  const nextTurn = selectedTurn === null ? 1 : selectedTurn + 1;

  return (
    <div className="flex shrink-0 items-center gap-1 border-l border-border pl-3">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("battlePanel.single.turnStepper.previous")}
        disabled={previousTurn === null || previousTurn < 1}
        onClick={() => {
          if (previousTurn !== null) onTurnSelect(previousTurn);
        }}
      >
        <ChevronLeft className="size-4" />
      </Button>
      <span
        className="min-w-16 text-center text-xs font-medium tabular-nums text-muted-foreground"
        aria-live="polite"
      >
        {t("battleUi.log.turnPosition", {
          current: selectedTurn ?? "–",
          total: totalTurns,
        })}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("battlePanel.single.turnStepper.next")}
        disabled={nextTurn > totalTurns}
        onClick={() => onTurnSelect(nextTurn)}
      >
        <ChevronRight className="size-4" />
      </Button>
    </div>
  );
}
