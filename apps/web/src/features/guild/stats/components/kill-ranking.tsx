import type { ReactNode } from "react";
import { LeaderboardPreview } from "@/components/common/leaderboard-preview";
import { useTranslation } from "react-i18next";
import { FullRankingLink } from "./full-ranking-link";
import type { KilledNpcType } from "@/constants/npc";

type KillRankingProps = {
  guildId: string;
  npcType: KilledNpcType;
  target: "ranking" | "npcs";
  isLoading?: boolean;
  hasActiveFilters: boolean;
  participants?: number;
  viewerRank?: number;
  children: ReactNode[];
};

export function KillRanking({
  guildId,
  npcType,
  target,
  isLoading,
  hasActiveFilters,
  viewerRank,
  participants,
  children,
}: KillRankingProps) {
  const { t } = useTranslation();

  const members = target === "ranking";
  const prefix = members ? "kills.memberRanking" : "kills.topNpcs";
  const title = t(`${prefix}.title`, { type: t(`npcType.${npcType}`) });

  return (
    <LeaderboardPreview
      title={title}
      count={
        participants ? (
          <>
            <span aria-hidden>{participants}</span>
            <span className="sr-only">
              {t("kills.memberRanking.participants", { count: participants })}
            </span>
          </>
        ) : undefined
      }
      isLoading={isLoading}
      viewerRank={viewerRank}
      emptyScene={members ? "ranking" : "hunt"}
      emptyMessage={t(
        `${prefix}.${hasActiveFilters ? "filteredNoData" : "noData"}`,
      )}
      actions={
        <FullRankingLink npcType={npcType} guildId={guildId} target={target} />
      }
    >
      {children}
    </LeaderboardPreview>
  );
}
