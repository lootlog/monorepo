import type { UseQueryOptions } from "@tanstack/react-query";
import {
  getGetGuildPermissionsQueryKey,
  getGetGuildPermissionsQueryOptions,
  getGuildPermissions,
  type GetGuildPermissions200Item,
} from "@lootlog/client/main";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";

const GUILD_PERMISSIONS_STALE_TIME = 5 * 60 * 1000;

export const getGuildPermissionsQueryOptions = (
  guildId: string,
  query?: Partial<UseQueryOptions<GetGuildPermissions200Item[]>>,
) => {
  const queryKey = getGetGuildPermissionsQueryKey({ guildId });

  return getGetGuildPermissionsQueryOptions(
    { guildId },
    {
      query: {
        staleTime: GUILD_PERMISSIONS_STALE_TIME,
        ...query,
        queryKey,
        queryFn: async ({ signal }) =>
          (await readGameClientBootstrap("guildPermissions", queryKey)) ??
          getGuildPermissions({ guildId }, { signal }),
      },
    },
  );
};
