import { Outlet, useParams } from "@tanstack/react-router";
import { useGetCurrentUserAccessibleGuilds } from "@lootlog/client/main";
import { findGuildByRouteId } from "@/lib/current-user-guilds";
import { useEventSocket } from "./hooks/socket/use-event-socket";

export const EventRouteLayout = () => {
  const { guildId: routeGuildId, eventId } = useParams({ strict: false });
  const { data: guilds } = useGetCurrentUserAccessibleGuilds();

  const guild = findGuildByRouteId(guilds, routeGuildId);

  useEventSocket({
    guildId: guild?.id,
    routeGuildId,
    eventId,
  });

  return <Outlet />;
};
