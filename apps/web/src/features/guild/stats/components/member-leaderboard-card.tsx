import type { KilledNpcType } from "@/constants/npc";
import type { GuildKillStatsResponseDtoMemberRankingItem } from "@lootlog/client/main";
import { KillRanking } from "./kill-ranking";

import { MemberIdentity } from "@/components/common/member-identity";
import { getDiscordAvatarUrl } from "@lootlog/domain/discord-avatar";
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

  const ranked = (data ?? [])
    .flatMap((member) => {
      const participations = member.participationsByType[npcType] ?? 0;

      return participations > 0 ? [{ ...member, participations }] : [];
    })
    .sort((a, b) => b.participations - a.participations);

  const ownIndex = ranked.findIndex((member) => isViewer(member.member.userId));
  const ownMember = ranked[ownIndex];
  const leaders = ranked.slice(0, LEADERBOARD_SIZE);

  if (ownMember && ownIndex >= LEADERBOARD_SIZE)
    leaders[LEADERBOARD_SIZE - 1] = ownMember;

  const renderRow = (member: (typeof ranked)[number], rank: number) => (
    <StatsLeaderboardRow
      key={member.member.id}
      rank={rank}
      media={
        <MemberIdentity
          member={{ memberId: member.member.id }}
          fallback={{
            name: member.member.name,
            avatarUrl: getDiscordAvatarUrl(
              member.member.userId,
              member.member.avatar,
              64,
            ),
          }}
          display="avatar"
          interactive={false}
          avatarClassName="size-8"
        />
      }
      title={
        <MemberIdentity
          member={{ memberId: member.member.id }}
          fallback={{ name: member.member.name }}
          display="name"
          nameClassName="leading-tight"
        />
      }
      value={member.participations}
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
      {leaders.map((member, index) =>
        renderRow(member, member === ownMember ? ownIndex + 1 : index + 1),
      )}
    </KillRanking>
  );
};
