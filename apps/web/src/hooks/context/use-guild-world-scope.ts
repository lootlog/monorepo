import { useGetWorldsByGuildId } from "@lootlog/client/main";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useGuildWorld } from "@/hooks/context/use-guild-world";

export const useGuildWorldScope = ({ enabled = true } = {}) => {
  const guildId = useGuildId();
  const { world } = useGuildWorld();
  const readsAllWorlds = world === null;

  const worldsQuery = useGetWorldsByGuildId(
    { guildId: guildId ?? "" },
    { query: { enabled: enabled && Boolean(guildId) && readsAllWorlds } },
  );

  return {
    guildId,
    world,
    worlds: world ? [world] : worldsQuery.data,
    readsAllWorlds,
    hasWorldsError: readsAllWorlds && worldsQuery.isError,
    isFetchingWorlds: readsAllWorlds && worldsQuery.isFetching,
    refetchWorlds: worldsQuery.refetch,
  };
};
