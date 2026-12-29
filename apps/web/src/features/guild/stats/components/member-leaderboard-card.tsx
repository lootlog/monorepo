import { memberStatsLink } from "../utils/stats-detail-links";
import type { StatsSettings } from "../hooks/use-stats-settings";
import { PREVIEW_SIZE } from "@/components/common/leaderboard-preview";
import { useTranslation } from "react-i18next";
import { formatNumber } from "@lootlog/domain/locale";
import { rankMembers } from "../utils/filter-ranked-members";
import type { KilledNpcType } from "@/constants/npc";
import type { GuildKillStatsResponseDtoMemberRankingItem } from "@lootlog/client/main";
import { KillRanking } from "./kill-ranking";

import { MemberIdentity } from "@/components/common/member-identity";
import { LEADERBOARD_SIZE } from "@/components/common/stats-leaderboard-section";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { useIsViewer } from "@/hooks/auth/use-is-viewer";

type MemberLeaderboardCardProps = {
  settings?: StatsSettings;
  data?: GuildKillStatsResponseDtoMemberRankingItem[];
  npcType: KilledNpcType;
  isLoading?: boolean;
  guildId: string;
  hasActiveFilters?: boolean;
};

export const MemberLeaderboardCard = ({
  data,
  settings,
  npcType,
  isLoading,
  guildId,
  hasActiveFilters = false,
}: MemberLeaderboardCardProps) => {
  const { t } = useTranslation();
  const isViewer = useIsViewer();

  const ranked = rankMembers(data ?? [], "", {
    field: npcType,
    asc: false,
  }).filter((entry) => (entry.participationsByType[npcType] ?? 0) > 0);

  const ownIndex = ranked.findIndex((member) => isViewer(member.member.userId));
  const ownMember = ranked[ownIndex];
  const third = ranked[PREVIEW_SIZE - 1];

  const gap =
    third && ownMember && ownMember.rank > PREVIEW_SIZE
      ? (third.participationsByType[npcType] ?? 0) -
        (ownMember.participationsByType[npcType] ?? 0)
      : undefined;

  const leaders = ranked.slice(0, LEADERBOARD_SIZE);

  if (ownMember && ownIndex >= LEADERBOARD_SIZE)
    leaders[LEADERBOARD_SIZE - 1] = ownMember;

  const renderRow = (member: (typeof ranked)[number]) => (
    <StatsLeaderboardRow
      key={member.member.id}
      rank={member.rank}
      movement={member.movement}
      title={
        <MemberIdentity
          member={{ memberId: member.member.id }}
          fallback={{ name: member.member.name }}
          display="name"
          nameClassName="leading-tight"
        />
      }
      subtitle={
        member === third && gap !== undefined
          ? gap === 0
            ? t("kills.memberRanking.tie")
            : t("kills.memberRanking.gap", {
                value: formatNumber(gap),
                count: gap,
              })
          : undefined
      }
      value={member.participationsByType[npcType] ?? 0}
      isViewer={isViewer(member.member.userId)}
      link={memberStatsLink(guildId, member.member.id, settings, npcType)}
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
      participants={ranked.length}
      viewerRank={ownMember?.rank}
    >
      {leaders.map(renderRow)}
    </KillRanking>
  );
};
