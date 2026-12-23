import { useGetCurrentUserAccessibleGuilds } from "@lootlog/client/main";
import { HERO_RUN_FEED } from "@/features/guild/hero-runs/hero-run-feed";
import { useGateway } from "@/hooks/utils/use-gateway";
import { useGuildRecordSocket } from "@/hooks/utils/use-guild-record-socket";
import { HERO_SIGHTING_FEED } from "./hero-sighting-feed";

export const HeroesSocketSubscription = () => {
  const { socket } = useGateway();
  const { data: guilds } = useGetCurrentUserAccessibleGuilds();

  useGuildRecordSocket({ socket, guilds, feed: HERO_SIGHTING_FEED });
  useGuildRecordSocket({ socket, guilds, feed: HERO_RUN_FEED });

  return null;
};
