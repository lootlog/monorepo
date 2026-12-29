import { PREVIEW_SIZE } from "@/components/common/leaderboard-preview";
import { StatsComputedAt } from "@/components/common/stats-computed-at";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { useMediaQuery } from "usehooks-ts";
import { KillAnalyticsTrendSkeleton } from "@/components/common/kill-analytics/kill-analytics-trend-skeleton";
import { useStatsNpcType } from "./hooks/use-stats-npc-type";
import "@/components/common/ranking-previews.css";
import { useTranslation } from "react-i18next";
import { KillStatsOverview } from "@/components/common/kill-analytics/kill-stats-overview";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import { FilterBar } from "@/components/common/filter-bar";
import { StatsFiltersSkeleton } from "./components/stats-filters-skeleton";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";

export const KillStatsPageSkeleton = () => {
  const { t } = useTranslation();
  const [npcType] = useStatsNpcType();
  const usesFilterBar = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);

  return (
    <div aria-busy="true">
      <FilterBar
        toolbarMeta={<StatsComputedAt isLoading />}
        ariaLabel={t("kills.filters.title")}
      >
        {usesFilterBar && <StatsFiltersSkeleton count={2} />}
      </FilterBar>
      <KillStatsOverview
        isLoading
        selectedType={npcType}
        types={TRACKABLE_NPC_TYPES.map((type) => ({
          type,
          kills: 0,
        }))}
      />
      <div className="ranking-previews kill-rankings">
        <StatsLeaderboardSection
          loadingRows={PREVIEW_SIZE}
          title={t("kills.memberRanking.title", {
            type: t(`npcType.${npcType}`),
          })}
          isLoading
        >
          {null}
        </StatsLeaderboardSection>
        <StatsLeaderboardSection
          loadingRows={PREVIEW_SIZE}
          title={t("kills.topNpcs.title", {
            type: t(`npcType.${npcType}`),
          })}
          isLoading
        >
          {null}
        </StatsLeaderboardSection>
      </div>
      <KillAnalyticsTrendSkeleton title={t("statistics.daily")} />
    </div>
  );
};
