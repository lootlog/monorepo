import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { ChartSection } from "@/components/common/chart-section";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";
import { useTranslation } from "react-i18next";
import { BattleRecordsSection } from "./battle-records-section";
import { CombatProfileOverview } from "./combat-profile-overview";

export function BattleAnalyticsOverviewSkeleton() {
  const { t } = useTranslation();

  return (
    <>
      <CombatProfileOverview data={undefined} isLoading />
      <BattleRecordsSection streak={undefined} duration={undefined} isLoading />
      <StatsSectionColumns className="xl:grid-cols-3 xl:*:first:col-span-2">
        <StatsLeaderboardSection
          title={t("battlePanel.statistics.opponents.title")}
          loadingRows={PROFESSION_SHORTNAMES.length}
          isLoading
        >
          {null}
        </StatsLeaderboardSection>
        <StatsLeaderboardSection
          title={t("battlePanel.statistics.professionWinRate.title")}
          isLoading
          loadingRows={PROFESSION_SHORTNAMES.length}
        >
          {null}
        </StatsLeaderboardSection>
      </StatsSectionColumns>
      <ChartSection
        title={t("battlePanel.statistics.phGrowth.title")}
        isLoading
      >
        {null}
      </ChartSection>
    </>
  );
}
