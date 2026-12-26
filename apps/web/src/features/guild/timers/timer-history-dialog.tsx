import { upperFirst } from "es-toolkit";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { HistoryDialog } from "@/components/common/history-dialog";
import { useGuildWorld } from "@/hooks/context/use-guild-world";
import { TimerHistoryEntry } from "./timer-history-entry";
import {
  TIMER_HISTORY_LIMIT,
  useTimerHistory,
  type TimerHistoryTarget,
} from "./use-timer-history";
import { useRestoreTimer } from "./use-timer-mutations";

type TimerHistoryDialogProps = {
  target: TimerHistoryTarget | null;
  onClose: () => void;
};

export const TimerHistoryDialog = ({
  target,
  onClose,
}: TimerHistoryDialogProps) => {
  const { t } = useTranslation();
  const { world } = useGuildWorld();
  const [shown, setShown] = useState(target);

  if (target !== null && target !== shown) setShown(target);

  const query = useTimerHistory(shown, target !== null);

  const { restoreTimer, restoringEntryId } = useRestoreTimer();
  const showsTimer = shown?.kind === "timer";

  const history = query.history;

  return (
    <HistoryDialog
      query={query}
      emptyTitle={t("timers.history.empty")}
      errorTitle={t("timers.history.loadError")}
      open={target !== null}
      onClose={onClose}
      title={
        shown?.kind === "timer"
          ? t("timers.history.timerTitle", {
              name: shown.timer.npc?.name ?? shown.timer.timerKey,
            })
          : t("timers.history.recentTitle")
      }
      description={
        shown?.kind === "timer"
          ? t("timers.history.timerDescription", {
              world: upperFirst(shown.timer.world),
              count: TIMER_HISTORY_LIMIT,
            })
          : t("timers.history.recentDescription", {
              count: TIMER_HISTORY_LIMIT,
            })
      }
    >
      {history?.length ? (
        <ol aria-label={t("timers.history.listLabel")} className="divide-y">
          {history.map((entry) => (
            <li key={entry.id}>
              <TimerHistoryEntry
                entry={entry}
                showTimer={!showsTimer}
                showWorld={!showsTimer && world === null}
                isRestoring={restoringEntryId === String(entry.id)}
                onRestore={restoreTimer}
              />
            </li>
          ))}
        </ol>
      ) : null}
    </HistoryDialog>
  );
};
