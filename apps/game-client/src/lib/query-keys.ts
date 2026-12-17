import { queryOptions } from "@tanstack/react-query";
import {
  getGetAllHeroSightingsQueryKey,
  getListReadyRoomsQueryKey,
  getGetAllTimersQueryKey,
  getGetCurrentUserAccessibleGuildsQueryKey,
  type UserCurrentGuildResponseDto,
} from "@lootlog/client/main";
import type { Timer } from "@/api/timers.api";

export const queryKeys = {
  guilds: () =>
    queryOptions<UserCurrentGuildResponseDto[]>({
      queryKey: getGetCurrentUserAccessibleGuildsQueryKey(),
    }).queryKey,
  timers: (world?: string) =>
    queryOptions<Timer[]>({
      queryKey: getGetAllTimersQueryKey({ world }),
    }).queryKey,
  allTimers: () => getGetAllTimersQueryKey(),
  heroSightings: (world: string) => getGetAllHeroSightingsQueryKey({ world }),
  allHeroSightings: () => getGetAllHeroSightingsQueryKey(),
  readyRooms: () => getListReadyRoomsQueryKey(),
};
