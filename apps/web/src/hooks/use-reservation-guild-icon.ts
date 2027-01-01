import { useGetCurrentUserGuilds } from "@lootlog/client/main";
import { findGuildByRouteId } from "@/lib/current-user-guilds";

type ReservationSourceGuild = {
  calendarPath: string;
  iconUrl: string | null;
};

export function useReservationGuildIcon(sourceGuild: ReservationSourceGuild) {
  const { data: guilds } = useGetCurrentUserGuilds();
  const guildPathSegment = sourceGuild.calendarPath.split("/")[1];

  const currentGuild = findGuildByRouteId(guilds, guildPathSegment);

  return currentGuild?.icon ?? sourceGuild.iconUrl;
}
