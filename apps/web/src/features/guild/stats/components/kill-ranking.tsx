import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import { FullRankingLink } from "./full-ranking-link";
import type { KilledNpcType } from "@/constants/npc";

type KillRankingProps = {
  guildId: string;
  npcType: KilledNpcType;
  target: "ranking" | "npcs";
  isLoading?: boolean;
  hasActiveFilters: boolean;
  viewerRank?: number;
  children: ReactNode[];
};

export const PREVIEW_SIZE = 3;

export function KillRanking({
  guildId,
  npcType,
  target,
  isLoading,
  hasActiveFilters,
  viewerRank,
  children,
}: KillRankingProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const members = target === "ranking";
  const prefix = members ? "kills.memberRanking" : "kills.topNpcs";
  const title = t(`${prefix}.title`, { type: t(`npcType.${npcType}`) });
  const canExpand = children.length > PREVIEW_SIZE;
  const Icon = expanded ? ChevronUp : ChevronDown;

  const ownPlace =
    viewerRank && viewerRank > PREVIEW_SIZE ? viewerRank : undefined;

  const label = ownPlace
    ? `#${ownPlace}`
    : t("kills.preview.top", { count: children.length });

  return (
    <StatsLeaderboardSection
      title={title}
      isLoading={isLoading}
      loadingRows={PREVIEW_SIZE}
      emptyScene={members ? "ranking" : "hunt"}
      emptyMessage={
        children.length
          ? undefined
          : t(`${prefix}.${hasActiveFilters ? "filteredNoData" : "noData"}`)
      }
      actions={
        <>
          {canExpand && (
            <Button
              data-ranking-toggle
              variant="ghost"
              size="sm"
              aria-expanded={expanded}
              aria-label={t(
                expanded ? "kills.preview.collapse" : "kills.preview.expand",
                {
                  title,
                  label: ownPlace
                    ? t("kills.preview.place", { rank: ownPlace })
                    : label,
                },
              )}
              onClick={() => setExpanded(!expanded)}
            >
              {label}
              <Icon aria-hidden />
            </Button>
          )}
          <FullRankingLink guildId={guildId} target={target} />
        </>
      }
    >
      {expanded ? children : children.slice(0, PREVIEW_SIZE)}
    </StatsLeaderboardSection>
  );
}
