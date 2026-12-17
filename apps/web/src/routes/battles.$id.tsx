import { createFileRoute } from "@tanstack/react-router";
import { PublicBattle } from "@/features/public-battle/public-battle";
import { PublicBattleSkeleton } from "@/features/public-battle/public-battle-skeleton";
import { battlePanelSingleBattleSearchParams } from "@/features/user/battle-panel/battle-panel-search";
import {
  getGetPublicBattleQueryOptions,
  getGetPublicBattleRawQueryOptions,
  getGetPublicBattleTimelineQueryOptions,
} from "@lootlog/client/battlelog";
import {
  ignoreNotFound,
  rethrowNotFoundOrError,
  withRouteLoaderCancellation,
} from "@/lib/router/route-errors";

export const Route = createFileRoute("/battles/$id")({
  staticData: {
    navigation: ({ t, match }) => ({
      label: t("common.documentTitle.publicBattle", { id: match.params?.id }),
    }),
  },
  validateSearch: battlePanelSingleBattleSearchParams.decode,
  loader: ({ abortController, context, params }) =>
    withRouteLoaderCancellation(abortController, async () => {
      try {
        await Promise.all([
          context.queryClient.ensureQueryData(
            getGetPublicBattleQueryOptions({
              battleId: params.id,
            }),
          ),
          context.queryClient
            .ensureQueryData(
              getGetPublicBattleRawQueryOptions({
                battleId: params.id,
              }),
            )
            .catch(ignoreNotFound),
        ]);
        void context.queryClient.prefetchQuery(
          getGetPublicBattleTimelineQueryOptions({
            battleId: params.id,
          }),
        );

        return null;
      } catch (error) {
        rethrowNotFoundOrError(error);
      }
    }),
  component: PublicBattle,
  pendingComponent: PublicBattleSkeleton,
});
