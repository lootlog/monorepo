import {
  getGetGuildAnnouncementQueryKey,
  getGetGuildAnnouncementQueryOptions,
  getGuildAnnouncement,
} from "@lootlog/client/main";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";

const ORGANIZATION_ANNOUNCEMENT_STALE_TIME = 5 * 60 * 1000;

export const getOrganizationAnnouncementQueryOptions = (guildId: string) => {
  const queryKey = getGetGuildAnnouncementQueryKey({ guildId });

  return getGetGuildAnnouncementQueryOptions(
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
            ? getGuildAnnouncement({ guildId }, { signal })
            : seeded;
        },
      },
    },
  );
};
