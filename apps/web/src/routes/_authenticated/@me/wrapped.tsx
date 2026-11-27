import { getLootsControllerGetUserWrappedQueryOptions } from "@lootlog/client/main";
import { createFileRoute } from "@tanstack/react-router";
import { WrappedPage } from "@/features/wrapped/wrapped-page";
import { WRAPPED_YEAR } from "@/features/wrapped/wrapped-year";
import { loadWrappedTranslations } from "@/i18n/config";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";
import { prefetchRouteQuery } from "@/lib/router/route-prefetch";

export const Route = createFileRoute("/_authenticated/@me/wrapped")({
  staticData: {
    navigation: ({ t }) => ({ label: t("layout.navigation.wrapped") }),
  },
  loader: ({ abortController, context }) =>
    withRouteLoaderCancellation(abortController, async () => {
      void prefetchRouteQuery(
        context.queryClient,
        getLootsControllerGetUserWrappedQueryOptions({ year: WRAPPED_YEAR }),
      ).catch(() => undefined);

      await loadWrappedTranslations();

      return null;
    }),
  component: WrappedPage,
});
