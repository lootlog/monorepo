import type { QueryClient } from "@tanstack/react-query";
import {
  getGetTimersQueryKey,
  type TimerResponseDto,
} from "@lootlog/client/main";
import {
  captureTimerRevision,
  patchTimerList,
  invalidateTimerHistory,
  type TimerChange,
  type TimerRevision,
} from "@lootlog/client/timers";

export const captureTimerList = (
  queryClient: QueryClient,
  guildId: string,
  world: string,
) =>
  captureTimerRevision(
    queryClient,
    getGetTimersQueryKey({ guildId }, { world }),
  );

export const applyTimerMutation = (
  queryClient: QueryClient,
  guildId: string,
  change: TimerChange<TimerResponseDto>,
  before: TimerRevision | undefined,
) => {
  patchTimerList(
    queryClient,
    getGetTimersQueryKey({ guildId }, { world: change.timer.world }),
    change,
    before,
  );
  void invalidateTimerHistory(queryClient, { ...change.timer, guildId });
};
