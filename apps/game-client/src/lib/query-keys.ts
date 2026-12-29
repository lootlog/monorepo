import { queryOptions } from "@tanstack/react-query";
import {
  getGetAllHeroRunsQueryKey,
  getGetAllHeroSightingsQueryKey,
  getListReadyRoomsQueryKey,
  getGetAllTimersQueryKey,
  getGetAurasQueryKey,
  getGetOwnAuraQueryKey,
  getGetCurrentUserAccessibleGuildsQueryKey,
  type UserCurrentGuildResponseDto,
} from "@lootlog/client/main";
import type { Timer } from "@/api/timers.api";

export const AURA_CATALOG = { auraCatalog: "2" } as const;

export const queryKeys = {
  auras: () => getGetAurasQueryKey(AURA_CATALOG),
  ownAura: () => getGetOwnAuraQueryKey(AURA_CATALOG),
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
  heroRuns: (world: string) => getGetAllHeroRunsQueryKey({ world }),
  allHeroRuns: () => getGetAllHeroRunsQueryKey(),
  readyRooms: () => getListReadyRoomsQueryKey(),
};
