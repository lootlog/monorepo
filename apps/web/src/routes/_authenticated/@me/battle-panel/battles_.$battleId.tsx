import { createFileRoute } from "@tanstack/react-router";
import { BattlePanelSingleBattle } from "@/features/user/battle-panel/battle-panel-single-battle/battle-panel-single-battle";
import { BattlePanelSingleBattleSkeleton } from "@/features/user/battle-panel/battle-panel-single-battle/battle-panel-single-battle-skeleton";
import { battlePanelSingleBattleSearchParams } from "@/features/user/battle-panel/battle-panel-search";
import {
  getBattlesControllerGetBattleQueryOptions,
  getBattlesControllerGetBattleRawDataQueryOptions,
} from "@lootlog/client/battlelog";
import {
  ignoreNotFound,
  rethrowNotFoundOrError,
  withRouteLoaderCancellation,
} from "@/lib/router/route-errors";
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
        const [battle] = await Promise.all([
          context.queryClient.ensureQueryData(
            getBattlesControllerGetBattleQueryOptions({
              battleId: params.battleId,
            }),
          ),
          context.queryClient
            .ensureQueryData(
              getBattlesControllerGetBattleRawDataQueryOptions({
                battleId: params.battleId,
              }),
            )
            .catch(ignoreNotFound),
        ]);

        return { battle };
      } catch (error) {
        rethrowNotFoundOrError(error);
      }
    }),
  component: BattlePanelSingleBattle,
  pendingComponent: BattlePanelSingleBattleSkeleton,
});
