import { createFileRoute, redirect } from "@tanstack/react-router";
import { AbyssSeasonLayout } from "@/features/user/battle-panel/battle-panel-abyss/abyss-season-layout";
import { loadAbyssSeasonRoute } from "@/features/user/battle-panel/battle-panel-abyss/abyss-season-route-loader";
import { battlePanelAbyssSeasonSearchParams } from "@/features/user/battle-panel/battle-panel-search";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";

export const Route = createFileRoute(
  "/_authenticated/@me/battle-panel/abyss_/$seasonId",
)({
  staticData: {
    navigation: ({ t, parentPath }) => ({
      ancestors: [
        { label: t("layout.breadcrumbs.abyss"), path: `${parentPath}/abyss` },
      ],
      label: t("layout.breadcrumbs.abyssSeason"),
    }),
  },
  validateSearch: battlePanelAbyssSeasonSearchParams.decode,
  loader: ({ abortController, context, location, params, preload }) =>
    withRouteLoaderCancellation(abortController, async () => {
      if (preload) {
        return null;
      }

      const { search, characterId } = await loadAbyssSeasonRoute({
        queryClient: context.queryClient,
        search: location.search,
        seasonId: params.seasonId,
      });

      if (characterId && !search.characterId) {
        throw redirect({
          to: location.pathname,
          search: {
            ...battlePanelAbyssSeasonSearchParams.decode(location.search),
            characterId,
          },
        });
      }

      return null;
    }),
  component: AbyssSeasonLayout,
});
