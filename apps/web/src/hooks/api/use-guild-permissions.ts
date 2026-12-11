import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useGuildsControllerGetGuildPermissions } from "@lootlog/client/main";

export const useGuildAccessPolicy = (guildId: string) =>
  useGuildsControllerGetGuildPermissions(
    { guildId },
    {
      query: {
        select: (capabilities) => createAccessPolicy({ capabilities }),
        staleTime: 30_000,
      },
    },
  );

export const useGuildPermissions = () =>
  useGuildAccessPolicy(useGuildId() ?? "");
