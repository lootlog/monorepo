import { createFileRoute } from "@tanstack/react-router";
import { PublicWrappedPage } from "@/features/wrapped/public-wrapped-page";
import { loadWrappedTranslations } from "@/i18n/config";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";

export const Route = createFileRoute("/wrapped/$token")({
  staticData: {
    navigation: ({ t }) => ({
      label: t("common.documentTitle.publicWrapped"),
    }),
  },
  loader: ({ abortController }) =>
    withRouteLoaderCancellation(abortController, async () => {
      await loadWrappedTranslations();

      return null;
    }),
  component: PublicWrappedPage,
});
