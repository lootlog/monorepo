import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { normalizeTimerResponse } from "@/api/timers.api";
import { useTimersCache } from "@/features/timers/hooks/use-timers-cache";
import {
  useRestoreTimerFromHistory,
  type TimerHistoryResponseDto,
} from "@lootlog/client/main";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("timers");

export const useRestoreTimer = (onRestored: () => void) => {
  const { upsertTimer, captureRevision } = useTimersCache();
  const { mutate, isPending } = useRestoreTimerFromHistory();

  const restoreTimer = (entry: TimerHistoryResponseDto) => {
    const before = captureRevision(entry.world);
    mutate(
      {
        pathParams: {
          guildId: entry.guildId,
          historyEntryId: entry.id.toString(),
        },
      },
      {
        onSuccess: (timer) => {
          upsertTimer(normalizeTimerResponse(timer), before);
          showRuntimeMessage(
            t(
              entry.action === "RESET"
                ? "history.undoResetSuccess"
                : "history.restoreSuccess",
            ),
          );
          onRestored();
        },
        onError: () =>
          showRuntimeMessage(
            t(
              entry.action === "RESET"
                ? "history.undoResetFailed"
                : "history.restoreFailed",
            ),
          ),
      },
    );
  };

  return { restoreTimer, isPending };
};
