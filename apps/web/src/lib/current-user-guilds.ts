import {
  getGetCurrentUserGuildsQueryKey,
  refreshCurrentUserGuilds as refreshCurrentUserGuildsRequest,
} from "@lootlog/client/main";
import type { QueryClient } from "@tanstack/react-query";

type GuildRoute = { id: string; vanityUrl?: string | null };

export const guildRouteIds = (
  guilds: readonly GuildRoute[] | undefined,
  guildId: string,
) => {
  const guild = guilds?.find((entry) => entry.id === guildId);

  return guild?.vanityUrl ? [guildId, guild.vanityUrl] : [guildId];
};

export const refreshCurrentUserGuilds = async (queryClient: QueryClient) => {
  const queryKey = getGetCurrentUserGuildsQueryKey();

  await queryClient.cancelQueries({ queryKey });
  const guilds = await refreshCurrentUserGuildsRequest();
  queryClient.setQueryData(queryKey, guilds);

  return guilds;
};

export const findGuildByRouteId = <TGuild extends GuildRoute>(
  guilds: readonly TGuild[] | undefined,
  routeGuildId: string | undefined,
) =>
  guilds?.find(
    (guild) => guild.id === routeGuildId || guild.vanityUrl === routeGuildId,
  );
