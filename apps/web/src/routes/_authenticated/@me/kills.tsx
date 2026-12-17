import { createFileRoute } from "@tanstack/react-router";
import { KillsPage } from "@/features/user/kills/kills";
import { killsSearchParams } from "@/features/user/kills/kills-search";
import { KillsPageSkeleton } from "@/features/user/kills/kills-page-skeleton";
import { ROUTES } from "@/config/routes";

export const Route = createFileRoute("/_authenticated/@me/kills")({
  staticData: {
    navigation: ({ t }) => ({
      ancestors: [
        {
          label: t("layout.navigation.dashboard"),
          path: ROUTES.user.dashboard,
        },
      ],
      label: t("layout.breadcrumbs.npcRanking"),
    }),
  },
  validateSearch: killsSearchParams.decode,
  component: KillsPage,
  pendingComponent: KillsPageSkeleton,
});
