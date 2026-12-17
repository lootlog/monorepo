import { createFileRoute } from "@tanstack/react-router";
import { statsSearchParams } from "@/features/guild/stats/stats-search";
import { StatsMobileListSkeleton } from "@/features/guild/stats/components/stats-mobile-list-skeleton";
import { StatsNpcsList } from "@/features/guild/stats/stats-npcs-list";
import { StatsTablePageSkeleton } from "@/features/guild/stats/stats-table-page-skeleton";

export const Route = createFileRoute("/_authenticated/$guildId/stats/npcs/")({
  validateSearch: statsSearchParams.decode,
  staticData: {
    navigation: ({ t }) => ({ label: t("common.breadcrumbs.npcs"), tab: true }),
  },
  component: StatsNpcsList,
  pendingComponent: () => (
    <StatsTablePageSkeleton
      mobileSkeleton={<StatsMobileListSkeleton media="npcTile" />}
    />
  ),
});
