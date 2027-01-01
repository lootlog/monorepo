import {
  getGetGuildAnnouncementQueryKey,
  getGetGuildAnnouncementQueryOptions,
  getGuildAnnouncement,
} from "@lootlog/client/main";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";

const GUILD_ANNOUNCEMENT_STALE_TIME = 5 * 60 * 1000;

export const getGuildAnnouncementQueryOptions = (guildId: string) => {
  const queryKey = getGetGuildAnnouncementQueryKey({ guildId });

  return getGetGuildAnnouncementQueryOptions(
    { guildId },
    {
      query: {
        staleTime: GUILD_ANNOUNCEMENT_STALE_TIME,
        queryKey,
        queryFn: async ({ signal }) => {
          const seeded = await readGameClientBootstrap(
            "guildAnnouncements",
            queryKey,
          );

          return seeded === undefined
            ? getGuildAnnouncement({ guildId }, { signal })
            : seeded;
        },
      },
    },
  );
};
