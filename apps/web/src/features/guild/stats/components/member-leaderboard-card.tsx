import { rankMembers } from "../utils/filter-ranked-members";
import type { KilledNpcType } from "@/constants/npc";
import type { GuildKillStatsResponseDtoMemberRankingItem } from "@lootlog/client/main";
import { KillRanking } from "./kill-ranking";

import { MemberIdentity } from "@/components/common/member-identity";
import { LEADERBOARD_SIZE } from "@/components/common/stats-leaderboard-section";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { useIsViewer } from "@/hooks/auth/use-is-viewer";

type MemberLeaderboardCardProps = {
  data?: GuildKillStatsResponseDtoMemberRankingItem[];
  npcType: KilledNpcType;
  isLoading?: boolean;
  guildId: string;
  hasActiveFilters?: boolean;
};

export const MemberLeaderboardCard = ({
  data,
  npcType,
  isLoading,
  guildId,
  hasActiveFilters = false,
}: MemberLeaderboardCardProps) => {
  const isViewer = useIsViewer();

  const ranked = rankMembers(data ?? [], "", {
    field: npcType,
    asc: false,
  }).filter((entry) => (entry.participationsByType[npcType] ?? 0) > 0);

  const ownIndex = ranked.findIndex((member) => isViewer(member.member.userId));
  const ownMember = ranked[ownIndex];
  const leaders = ranked.slice(0, LEADERBOARD_SIZE);

  if (ownMember && ownIndex >= LEADERBOARD_SIZE)
    leaders[LEADERBOARD_SIZE - 1] = ownMember;

  const renderRow = (member: (typeof ranked)[number]) => (
    <StatsLeaderboardRow
      key={member.member.id}
      rank={member.rank}
      title={
        <MemberIdentity
          member={{ memberId: member.member.id }}
          fallback={{ name: member.member.name }}
          display="name"
          nameClassName="leading-tight"
        />
      }
      value={member.participationsByType[npcType] ?? 0}
      isViewer={isViewer(member.member.userId)}
      link={{
        to: "/$guildId/stats/members/$memberId",
        params: { guildId, memberId: String(member.member.id) },
      }}
    />
  );

  return (
    <KillRanking
      key={npcType}
      guildId={guildId}
      npcType={npcType}
      target="ranking"
      isLoading={isLoading}
      hasActiveFilters={hasActiveFilters}
      viewerRank={ownIndex + 1}
    >
      {leaders.map(renderRow)}
    </KillRanking>
  );
};
