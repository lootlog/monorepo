import { createFileRoute } from "@tanstack/react-router";
import { statsSearchParams } from "@/features/guild/stats/stats-search";
import { StatsMobileListSkeleton } from "@/features/guild/stats/components/stats-mobile-list-skeleton";
import { StatsRanking } from "@/features/guild/stats/stats-ranking";
import { StatsTablePageSkeleton } from "@/features/guild/stats/stats-table-page-skeleton";

export const Route = createFileRoute("/_authenticated/$guildId/stats/ranking")({
  validateSearch: statsSearchParams.decode,
  staticData: {
    navigation: ({ t }) => ({
      label: t("common.breadcrumbs.memberRanking"),
      tab: true,
    }),
  },
  component: StatsRanking,
  pendingComponent: () => (
    <StatsTablePageSkeleton
      rowContent="text"
      mobileSkeleton={<StatsMobileListSkeleton media="avatar" withTypeCounts />}
    />
  ),
});
