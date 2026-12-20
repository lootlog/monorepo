import { createBattle } from "@/api/battle.api";
import { GAME_EVENT_RETRY_OPTIONS } from "@/api/retry-policy";
import {
  getErrorStatusCode,
  shouldRetryLoggedActionStatus,
} from "@/lib/logs/log-actions";
import {
  recordBattleSummary,
  type SummaryContext,
} from "@/store/battle-summary.store";
import { releaseBattleSubmission } from "./battle-submission-ledger";

export type BattleIntent = Parameters<typeof createBattle>[0] & {
  summary: SummaryContext;
};

export function submitBattle(
  battleIntent: BattleIntent,
  isCurrent: () => boolean,
): void {
  const { summary, ...request } = battleIntent;
  createBattle(request)
    .then(
      ({ battleId }) => {
        recordBattleSummary({ ...summary, battleId }, isCurrent());
      },
      (error) => {
        if (
          shouldRetryLoggedActionStatus(
            getErrorStatusCode(error),
            GAME_EVENT_RETRY_OPTIONS,
          )
        ) {
          releaseBattleSubmission(battleIntent.submissionId);
        }

        console.warn("[BattleEventProcessor] Failed to create battle:", error);
      },
    )
    .catch((error) =>
      console.warn("[BattleEventProcessor] Failed to display summary:", error),
    );
}
