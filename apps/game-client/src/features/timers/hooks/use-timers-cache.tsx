import { useQueryClient } from "@tanstack/react-query";
import type { Timer } from "@/api/timers.api";
import { removeSupersededHeroRun } from "@/hooks/api/hero-runs-cache";
import { queryKeys } from "@/lib/query-keys";
import { getGameAccessPolicy } from "@/lib/game-access-cache";
import {
  canReadTimer,
  captureTimerRevision,
  type TimerRevision,
  patchTimerList,
  invalidateTimerHistory,
} from "@lootlog/client/timers";
import type { TimerIdentity } from "@lootlog/domain/timers";

export const useTimersCache = () => {
  const queryClient = useQueryClient();

  const captureRevision = (world: string) =>
    captureTimerRevision(queryClient, queryKeys.timers(world));

  const upsertTimer = (timer: Timer, before?: TimerRevision) => {
    if (!timer.world || !canReadTimer(getGameAccessPolicy(queryClient), timer))
      return;

    patchTimerList(
      queryClient,
      queryKeys.timers(timer.world),
      {
        kind: "upsert",
        timer: { ...timer, isPending: false },
      },
      before,
    );
    removeSupersededHeroRun(queryClient, timer);
    void invalidateTimerHistory(queryClient, timer);
  };

  const removeTimer = (timer: TimerIdentity, before?: TimerRevision) => {
    if (!timer.world) return;
    patchTimerList(
      queryClient,
      queryKeys.timers(timer.world),
      {
        kind: "remove",
        timer,
      },
      before,
    );
    void invalidateTimerHistory(queryClient, timer);
  };

  return { captureRevision, upsertTimer, removeTimer };
};
