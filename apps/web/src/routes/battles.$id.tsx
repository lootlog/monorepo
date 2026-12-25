import { createFileRoute } from "@tanstack/react-router";
import { PublicBattle } from "@/features/public-battle/public-battle";
import { PublicBattleSkeleton } from "@/features/public-battle/public-battle-skeleton";
import { battlePanelSingleBattleSearchParams } from "@/features/user/battle-panel/battle-panel-search";
import {
  getGetPublicBattleQueryOptions,
  getGetPublicBattleRawQueryOptions,
  getGetPublicBattleTimelineQueryOptions,
} from "@lootlog/client/battlelog";
import { rethrowBattleRouteError } from "@/lib/battle/battle-route-error";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";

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
        await context.queryClient.ensureQueryData(
          getGetPublicBattleQueryOptions({
            battleId: params.id,
          }),
        );

        void context.queryClient.prefetchQuery(
          getGetPublicBattleRawQueryOptions({
            battleId: params.id,
          }),
        );
        void context.queryClient.prefetchQuery(
          getGetPublicBattleTimelineQueryOptions({
            battleId: params.id,
          }),
        );

        return null;
      } catch (error) {
        rethrowBattleRouteError(error);
      }
    }),
  component: PublicBattle,
  pendingComponent: PublicBattleSkeleton,
});
