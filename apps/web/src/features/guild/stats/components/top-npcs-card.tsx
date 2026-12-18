import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import type { KilledNpcType } from "@/constants/npc";
import { formatLevel } from "@lootlog/domain/profession";
import { StatsLeaderboardNpcMedia } from "@/components/common/stats-leaderboard-npc-media";
import { useGetGuildTopNpcs } from "@lootlog/client/main";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import type { KillStatsPeriod } from "@/features/kills/kill-stats-period";
import { buildGuildTopNpcsParams } from "../utils/build-stats-query-params";
import {
  LEADERBOARD_SIZE,
  StatsLeaderboardSection,
} from "@/components/common/stats-leaderboard-section";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";

type TopNpcsCardProps = {
  guildId: string;
  npcType: KilledNpcType;
  world?: string;
  minLvl?: number;
  maxLvl?: number;
  period?: KillStatsPeriod;
};

export const TopNpcsCard = ({
  guildId,
  npcType,
  world,
  minLvl,
  maxLvl,
  period,
}: TopNpcsCardProps) => {
  const { t } = useTranslation();

  const topNpcsParams = buildGuildTopNpcsParams({
    limit: LEADERBOARD_SIZE,
    npcType,
    world,
    minLvl,
    maxLvl,
    period,
  });

  const query = useGetGuildTopNpcs({ guildId }, topNpcsParams, {
    query: {
      enabled: Boolean(guildId),
    },
  });

  const { data, isPending: isLoading } = query;

  const topNpcs = data?.topNpcs?.slice(0, LEADERBOARD_SIZE) ?? [];

  const hasActiveFilters =
    Boolean(minLvl) ||
    Boolean(maxLvl) ||
    (period !== undefined && period !== "all");

  const content = (
    <StatsLeaderboardSection
      title={t("kills.topNpcs.title")}
      description={t("kills.topNpcs.description", {
        type: t(`npcType.${npcType}`),
      })}
      isLoading={isLoading}
      emptyMessage={
        topNpcs.length === 0
          ? t(
              hasActiveFilters
                ? "kills.topNpcs.filteredNoData"
                : "kills.topNpcs.noData",
            )
          : undefined
      }
      actions={
        <ChevronLink
          render=<Link to="/$guildId/stats/npcs" params={{ guildId }} />
        >
          {t("kills.topNpcs.viewAll")}
        </ChevronLink>
      }
    >
      {topNpcs.map((npc, index) => (
        <StatsLeaderboardRow
          key={npc.npcId}
          rank={index + 1}
          media={
            npc.npcIcon && (
              <StatsLeaderboardNpcMedia
                npc={{
                  name: npc.npcName,
                  lvl: npc.npcLvl,
                  icon: npc.npcIcon,
                }}
              />
            )
          }
          title={npc.npcName}
          subtitle={t("kills.level", { level: formatLevel(npc.npcLvl) })}
          value={npc.uniqueKills}
          link={{
            to: "/$guildId/stats/npcs/$npcId",
            params: { guildId, npcId: String(npc.npcId) },
          }}
        />
      ))}
    </StatsLeaderboardSection>
  );

  return (
    <StatisticsQueryState query={query} loading={content} compact>
      {content}
    </StatisticsQueryState>
  );
};
