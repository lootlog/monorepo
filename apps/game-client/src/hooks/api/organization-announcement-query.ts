import {
  getGuildsControllerGetGuildAnnouncementQueryKey,
  getGuildsControllerGetGuildAnnouncementQueryOptions,
  guildsControllerGetGuildAnnouncement,
} from "@lootlog/client/main";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";

const ORGANIZATION_ANNOUNCEMENT_STALE_TIME = 5 * 60 * 1000;

export const getOrganizationAnnouncementQueryOptions = (guildId: string) => {
  const queryKey = getGuildsControllerGetGuildAnnouncementQueryKey({ guildId });

  return getGuildsControllerGetGuildAnnouncementQueryOptions(
    { guildId },
    {
      query: {
        staleTime: ORGANIZATION_ANNOUNCEMENT_STALE_TIME,
        queryKey,
        queryFn: async ({ signal }) => {
          const seeded = await readGameClientBootstrap(
            "organizationAnnouncements",
            queryKey,
          );

          return seeded === undefined
            ? guildsControllerGetGuildAnnouncement({ guildId }, { signal })
            : seeded;
        },
      },
    },
  );
};
