import type { Battle } from "@/lib/api/battlelog-types";
import { getPlayerVsPlayerBattles } from "@lootlog/client/battlelog";
import { useQuery } from "@tanstack/react-query";
import { getRecentOpponentBattleContext } from "../components/recent-opponent-battle-context";

export const useRecentOpponentBattles = (battle: Battle | undefined) => {
  const context = getRecentOpponentBattleContext(battle);

  const query = useQuery({
    queryKey: [
      "recent-opponent-battles",
      "v4",
      context?.characterId,
      context?.opponentId,
      context?.world,
    ],
    queryFn: ({ signal }) => {
      if (!context) {
        throw new Error("Missing recent opponent context");
      }

      return getPlayerVsPlayerBattles(
        {
          characterId: context.characterId,
          opponentId: context.opponentId,
          period: "all",
          size: 10,
          world: context.world,
        },
        { signal },
      );
    },
    enabled: context !== null,
    placeholderData: undefined,
  });

  const battles = query.data?.battles ?? [];

  return {
    ...query,
    battles,
    context,
  };
};
