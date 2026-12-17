import {
  getGetRecentTimerHistoryQueryKey,
  getGetTimerHistoryQueryKey,
} from "./generated/main";
import type { TimerIdentity } from "@lootlog/domain/timers";
import type { QueryClient } from "@tanstack/react-query";

export const invalidateTimerHistory = async (
  queryClient: QueryClient,
  { guildId, world, timerKey }: TimerIdentity,
) => {
  const queryKeys = [
    getGetRecentTimerHistoryQueryKey({ guildId, world }),
    getGetTimerHistoryQueryKey(
      { guildId, timerIdentifier: timerKey },
      { world },
    ),
  ];

  for (const queryKey of queryKeys)
    void queryClient.cancelQueries({ queryKey });

  await Promise.all(
    queryKeys.map((queryKey) =>
      queryClient.invalidateQueries({ queryKey, refetchType: "active" }),
    ),
  );
};
