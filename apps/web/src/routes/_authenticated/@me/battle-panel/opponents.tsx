import { createFileRoute, redirect } from "@tanstack/react-router";
import { HeadToHeadFullPage } from "@/features/user/battle-panel/battle-panel-statistics/head-to-head-full-page";
import { headToHeadPageCopy } from "@/features/user/battle-panel/battle-panel-statistics/head-to-head-page-copy";
import { BattlePanelH2hSkeleton } from "@/features/user/battle-panel/battle-panel-statistics/battle-panel-h2h-skeleton";
import { BattlePanelH2hCardSkeleton } from "@/features/user/battle-panel/components/battle-panel-h2h-card-skeleton";
import { ensureBattlePanelCharacterId } from "@/features/user/battle-panel/battle-panel-route-loader";
import {
  battlePanelHeadToHeadSearchParams,
  normalizeBattlePanelCharacterId,
} from "@/features/user/battle-panel/battle-panel-search";
import { getBattlesControllerGetHeadToHeadQueryOptions } from "@lootlog/client/battlelog";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";
import { buildHeadToHeadParams } from "@/features/user/battle-panel/battle-panel-request-params";

export const Route = createFileRoute(
  "/_authenticated/@me/battle-panel/opponents",
)({
  staticData: {
    navigation: ({ t }) => ({
      label: t("layout.breadcrumbs.opponents"),
      tab: true,
    }),
  },
  validateSearch: battlePanelHeadToHeadSearchParams.decode,
  loader: ({ abortController, context, location, preload }) =>
    withRouteLoaderCancellation(abortController, async () => {
      if (preload) {
        return null;
      }

      const search = battlePanelHeadToHeadSearchParams.read(location.search);

      const characterId = await ensureBattlePanelCharacterId({
        queryClient: context.queryClient,
        characterId: normalizeBattlePanelCharacterId(search.characterId),
      });

      if (characterId && !search.characterId) {
        throw redirect({
          to: "/@me/battle-panel/opponents",
          search: {
            ...battlePanelHeadToHeadSearchParams.decode(location.search),
            characterId,
          },
        });
      }

      await context.queryClient.prefetchQuery(
        getBattlesControllerGetHeadToHeadQueryOptions(
          buildHeadToHeadParams(search, {
            characterId,
            matchmaking: false,
            showPhFilter: true,
          }),
        ),
      );

      return null;
    }),
  component: HeadToHeadFullPage,
  pendingComponent: () => (
    <BattlePanelH2hSkeleton
      variant="head-to-head"
      {...headToHeadPageCopy}
      mobileCard={<BattlePanelH2hCardSkeleton />}
    />
  ),
});
