import { useGetCurrentUserAccessibleGuilds } from "@lootlog/client/main";
import { useGateway } from "@/hooks/utils/use-gateway";
import { useTimersSocket } from "./use-timers-socket";

export const TimersSocketSubscription = () => {
  const { socket } = useGateway();
  const { data: guilds } = useGetCurrentUserAccessibleGuilds();

  useTimersSocket({ socket, guilds });

  return null;
};
