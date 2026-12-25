import { createFileRoute } from "@tanstack/react-router";
import { BattlePanelSingleBattle } from "@/features/user/battle-panel/battle-panel-single-battle/battle-panel-single-battle";
import { BattlePanelSingleBattleSkeleton } from "@/features/user/battle-panel/battle-panel-single-battle/battle-panel-single-battle-skeleton";
import { battlePanelSingleBattleSearchParams } from "@/features/user/battle-panel/battle-panel-search";
import {
  getGetBattleQueryOptions,
  getGetBattleRawDataQueryOptions,
} from "@lootlog/client/battlelog";
import { rethrowBattleRouteError } from "@/lib/battle/battle-route-error";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";
import { getBattleRouteLabel } from "@/lib/battle/battle-route-label";

export const Route = createFileRoute(
  "/_authenticated/@me/battle-panel/battles_/$battleId",
)({
  staticData: {
    navigation: ({ t, match, currentBattle }) => ({
      label: getBattleRouteLabel(match, t, { currentBattle }),
    }),
  },
  validateSearch: battlePanelSingleBattleSearchParams.decode,
  loader: ({ abortController, context, params, preload }) =>
    withRouteLoaderCancellation(abortController, async () => {
      if (preload) {
        return null;
      }

      try {
        const battle = await context.queryClient.ensureQueryData(
          getGetBattleQueryOptions({
            battleId: params.battleId,
          }),
        );

        void context.queryClient.prefetchQuery(
          getGetBattleRawDataQueryOptions({
            battleId: params.battleId,
          }),
        );

        return { battle };
      } catch (error) {
        rethrowBattleRouteError(error);
      }
    }),
  component: BattlePanelSingleBattle,
  pendingComponent: BattlePanelSingleBattleSkeleton,
});
