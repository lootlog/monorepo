import { LeaderboardPreview } from "@/components/common/leaderboard-preview";
import type { LootStatsResponseDtoTopContributorsItem } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { MemberIdentity } from "@/components/common/member-identity";

import { LEADERBOARD_SIZE } from "@/components/common/stats-leaderboard-section";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { useIsViewer } from "@/hooks/auth/use-is-viewer";

type LootTopContributorsProps = {
  data?: LootStatsResponseDtoTopContributorsItem[];
  isLoading?: boolean;
};

export const LootTopContributors = ({
  data,
  isLoading,
}: LootTopContributorsProps) => {
  const { t } = useTranslation();
  const isViewer = useIsViewer();
  const contributors = data?.slice(0, LEADERBOARD_SIZE) ?? [];

  return (
    <LeaderboardPreview
      title={t("loots.stats.topContributors.title")}
      isLoading={isLoading}
      emptyMessage={t("loots.stats.topContributors.noData")}
    >
      {contributors.map((member, index) => (
        <StatsLeaderboardRow
          key={member.userId}
          rank={index + 1}
          title={
            <MemberIdentity
              member={{ memberId: member.memberId }}
              fallback={{ name: member.name }}
              display="name"
              nameClassName="leading-tight whitespace-normal wrap-anywhere"
            />
          }
          value={member.count}
          isViewer={isViewer(member.userId)}
        />
      ))}
    </LeaderboardPreview>
  );
};
