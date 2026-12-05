import { getLootsControllerGetGuildWrappedQueryOptions } from "@lootlog/client/main";
import { createFileRoute } from "@tanstack/react-router";
import { GuildWrappedPage } from "@/features/wrapped/guild-wrapped-page";
import { WRAPPED_YEAR } from "@/features/wrapped/wrapped-year";
import { loadWrappedTranslations } from "@/i18n/config";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";
import { prefetchRouteQuery } from "@/lib/router/route-prefetch";

export const Route = createFileRoute("/_authenticated/$guildId/wrapped")({
  staticData: {
    navigation: ({ t }) => ({ label: t("layout.navigation.wrapped") }),
  },
  loader: ({ abortController, context, params }) =>
    withRouteLoaderCancellation(abortController, async () => {
      void prefetchRouteQuery(
        context.queryClient,
        getLootsControllerGetGuildWrappedQueryOptions({
          guildId: params.guildId,
          year: WRAPPED_YEAR,
        }),
      ).catch(() => undefined);

      await loadWrappedTranslations();

      return null;
    }),
  component: GuildWrappedPage,
});
