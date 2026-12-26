import { BattleLog } from "@lootlog/battle-ui/components/battle-log";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import type { Battle, RawBattle } from "@/lib/api/battlelog-types";
import { RetryButton } from "@/components/common/retry-button";
import { AlertCircle, History } from "lucide-react";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { ReplayRetry } from "./replay-retry";
import { BattleLogTurnStepper } from "./battle-log-turn-stepper";

type BattleDetailLogProps = {
  battle: Battle | undefined;
  battleId: string;
  hideHeading: boolean;
  isUnavailable: boolean;
  rawBattle: RawBattle | undefined;
  replayRetry: ReplayRetry | undefined;
  scrollToSelectedTurnRequestId: number;
  scrollViewportRef: RefObject<HTMLDivElement | null>;
  selectedTurn: number | null;
  wrapperRef: RefObject<HTMLDivElement | null>;
  onListScroll: () => void;
  onSelectedTurnScrollComplete: (turn: number) => void;
  onTurnFocus: (turn: number) => void;
  onTurnSelect: (turn: number) => void;
};

export function BattleDetailLog({
  battle,
  battleId,
  hideHeading,
  isUnavailable,
  rawBattle,
  replayRetry,
  scrollToSelectedTurnRequestId,
  scrollViewportRef,
  selectedTurn,
  wrapperRef,
  onListScroll,
  onSelectedTurnScrollComplete,
  onTurnFocus,
  onTurnSelect,
}: BattleDetailLogProps) {
  const { t } = useTranslation();

  if (isUnavailable) {
    return (
      <EmptyState
        scene="history"
        icon={History}
        title={t("battleUi.log.unavailable")}
        description={t("battleUi.log.unavailableDescription")}
        fill
      />
    );
  }

  if (replayRetry && !rawBattle) {
    return (
      <EmptyState
        icon={AlertCircle}
        title={t("battleUi.log.loadError")}
        action={
          <RetryButton
            onRetry={replayRetry.onRetry}
            isRetrying={replayRetry.isRetrying}
          />
        }
        fill
      />
    );
  }

  if (!rawBattle || !battle) return null;

  return (
    <div ref={wrapperRef} className="min-w-0">
      <BattleLog
        key={battleId}
        hideHeading={hideHeading}
        scrollViewportRef={scrollViewportRef}
        rawBattle={rawBattle}
        warriors={battle.warriors}
        selectedTurn={selectedTurn}
        scrollToSelectedTurnRequestId={scrollToSelectedTurnRequestId}
        toolbarTrailing={
          <BattleLogTurnStepper
            selectedTurn={selectedTurn}
            totalTurns={rawBattle.events.length}
            onTurnSelect={onTurnSelect}
          />
        }
        onListScroll={onListScroll}
        onSelectedTurnScrollCancel={onSelectedTurnScrollComplete}
        onSelectedTurnScrollComplete={onSelectedTurnScrollComplete}
        onTurnSelect={onTurnSelect}
        onTurnFocus={onTurnFocus}
      />
    </div>
  );
}
