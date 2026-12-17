import {
  invalidateGetBattle,
  invalidateGetDashboardBattles,
  invalidateGetPublicBattle,
  invalidateGetPublicBattleRaw,
  invalidateGetPublicBattleTimeline,
} from "@lootlog/client/battlelog";
import type { QueryClient } from "@tanstack/react-query";

export const createBattleVisibilityInvalidations = (
  queryClient: QueryClient,
  battleIds: readonly string[],
) => {
  const invalidationPromises: Promise<unknown>[] = [
    invalidateGetDashboardBattles(queryClient),
  ];

  for (const battleId of battleIds) {
    invalidationPromises.push(
      invalidateGetBattle(queryClient, { battleId }),
      invalidateGetPublicBattle(queryClient, {
        battleId,
      }),
      invalidateGetPublicBattleRaw(queryClient, {
        battleId,
      }),
      invalidateGetPublicBattleTimeline(queryClient, {
        battleId,
      }),
    );
  }

  return invalidationPromises;
};
