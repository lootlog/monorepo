import type { GetHeroRunRankingWeek } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { MemberAvatar } from "@/components/common/member-avatar";
import { MemberIdentity } from "@/components/common/member-identity";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import { useSession } from "@/hooks/auth/use-session";
import { HeroRunsSkeleton } from "./hero-runs-skeleton";
import { useGuildHeroRunRanking } from "./use-guild-hero-run-ranking";

export const HeroRunsRanking = ({ week }: { week: GetHeroRunRankingWeek }) => {
  const { t } = useTranslation();
  const userId = useSession().data?.user.id;
  const query = useGuildHeroRunRanking(week);
  const entries = query.data ?? [];

  return (
    <StatisticsQueryState
      query={query}
      errorMessage={t("heroRuns.ranking.loadError")}
      loading={<HeroRunsSkeleton />}
    >
      <StatsLeaderboardSection
        title={t("heroRuns.ranking.title")}
        description={t("heroRuns.ranking.description")}
        emptyMessage={
          entries.length === 0
            ? t(
                week === "PREVIOUS"
                  ? "heroRuns.ranking.emptyPrevious"
                  : "heroRuns.ranking.empty",
              )
            : undefined
        }
      >
        {entries.map(({ member, laps, finds, points }) => (
          <StatsLeaderboardRow
            key={member.memberId}
            rank={entries.findIndex((entry) => entry.points === points) + 1}
            media={
              <MemberAvatar
                avatarUrl={member.avatarUrl}
                name={member.displayName}
                className="size-7"
              />
            }
            title={
              <MemberIdentity
                member={{ memberId: member.memberId }}
                fallback={{
                  name: member.displayName,
                  avatarUrl: member.avatarUrl,
                }}
                display="name"
              />
            }
            subtitle={`${t("heroRuns.ranking.laps", { count: laps })} · ${t("heroRuns.ranking.finds", { count: finds })}`}
            value={points}
            isViewer={userId !== undefined && member.userId === userId}
          />
        ))}
      </StatsLeaderboardSection>
    </StatisticsQueryState>
  );
};
