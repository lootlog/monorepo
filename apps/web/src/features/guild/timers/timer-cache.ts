import type { QueryClient } from "@tanstack/react-query";
import {
  getTimersControllerGetTimersQueryKey,
  type TimerResponseDto,
} from "@lootlog/client/main";
import { invalidateTimerHistory } from "@lootlog/client/timer-history";
import {
  removeTimerFromCollection,
  upsertTimerInCollection,
  type TimerIdentity,
} from "@lootlog/domain/timers";

const updateTimers = (
  queryClient: QueryClient,
  guildId: string,
  timer: TimerIdentity,
  update: (
    timers: TimerResponseDto[] | undefined,
  ) => TimerResponseDto[] | undefined,
) => {
  queryClient.setQueryData<TimerResponseDto[]>(
    getTimersControllerGetTimersQueryKey({ guildId }, { world: timer.world }),
    update,
  );
  void invalidateTimerHistory(queryClient, {
    guildId,
    world: timer.world,
    timerKey: timer.timerKey,
  });
};

export const writeTimerToCache = (
  queryClient: QueryClient,
  guildId: string,
  timer: TimerResponseDto,
) =>
  updateTimers(queryClient, guildId, timer, (timers) =>
    upsertTimerInCollection(timers, timer),
  );

export const removeTimerFromCache = (
  queryClient: QueryClient,
  guildId: string,
  timer: TimerIdentity,
) =>
  updateTimers(queryClient, guildId, timer, (timers) =>
    removeTimerFromCollection(timers, timer),
  );
