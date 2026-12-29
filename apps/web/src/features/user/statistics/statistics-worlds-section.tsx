import { upperFirst } from "es-toolkit";
import { useTranslation } from "react-i18next";
import type { UserKillAnalyticsResponseDto } from "@lootlog/client/main";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import type { StatisticsSearch } from "./statistics-search";
import { StatisticsDelta } from "./statistics-delta";
import { formatShare } from "@lootlog/domain/locale";

type StatisticsWorldsSectionProps = {
  canCompare: boolean;
  worlds: UserKillAnalyticsResponseDto["worlds"];
  search: StatisticsSearch;
};

export function StatisticsWorldsSection({
  worlds,
  canCompare,
  search,
}: StatisticsWorldsSectionProps) {
  const { t } = useTranslation();

  return (
    <StatsLeaderboardSection title={t("statistics.worlds")}>
      {worlds.map((world, index) => (
        <StatsLeaderboardRow
          key={world.world}
          rank={index + 1}
          title={upperFirst(world.world)}
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2">
              {formatShare(world.share / 100)}
              {canCompare && (
                <StatisticsDelta
                  delta={world.deltaKills}
                  percent={world.deltaPercent}
                />
              )}
            </span>
          }
          value={world.totalKills}
          link={{
            to: "/@me/statistics",
            search: { ...search, world: world.world },
          }}
        />
      ))}
    </StatsLeaderboardSection>
  );
}
