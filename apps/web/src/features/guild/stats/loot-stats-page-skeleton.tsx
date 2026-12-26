import { StatsComputedAt } from "@/components/common/stats-computed-at";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { useMediaQuery } from "usehooks-ts";
import { useTranslation } from "react-i18next";
import { LootOverviewCards } from "@/components/common/loot-stats/loot-overview-cards";
import { LootTopContributors } from "./components/loot-top-contributors";
import { LootTopItems } from "./components/loot-top-items";
import { LootStatsBreakdown } from "@/components/common/loot-stats/loot-stats-breakdown";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";
import { FilterBar } from "@/components/common/filter-bar";
import { StatsFiltersSkeleton } from "./components/stats-filters-skeleton";

export const LootStatsPageSkeleton = () => {
  const { t } = useTranslation();
  const usesFilterBar = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);

  return (
    <div aria-busy="true">
      <FilterBar
        toolbarMeta={<StatsComputedAt isLoading />}
        ariaLabel={t("kills.filters.title")}
      >
        {usesFilterBar && <StatsFiltersSkeleton count={2} />}
      </FilterBar>
      <LootOverviewCards isLoading />
      <LootStatsBreakdown isLoading />
      <StatsSectionColumns fill className="xl:grid-cols-2">
        <LootTopContributors isLoading />
        <LootTopItems isLoading />
      </StatsSectionColumns>
    </div>
  );
};
