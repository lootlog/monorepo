import { useQueries } from "@tanstack/react-query";
import { getGetHeroSightingsQueryOptions } from "@lootlog/client/main";
import { combineWorldQueries } from "@/hooks/api/combine-world-queries";
import { useGuildWorldScope } from "@/hooks/context/use-guild-world-scope";

export const useGuildHeroSightings = ({ enabled = true } = {}) => {
  const scope = useGuildWorldScope({ enabled });
  const { guildId, worlds } = scope;

  return useQueries({
    queries: (worlds ?? []).map((world) =>
      getGetHeroSightingsQueryOptions(
        { guildId: guildId ?? "" },
        { world },
        { query: { enabled: enabled && Boolean(guildId), staleTime: 15_000 } },
      ),
    ),
    combine: (results) => {
      const { data, ...state } = combineWorldQueries(scope, results);

      return { ...state, sightings: data?.flat() };
    },
  });
};
