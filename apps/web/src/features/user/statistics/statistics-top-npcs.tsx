import { npcTileData } from "@/components/tiles/npc-tile-data";
import { StatisticsDelta } from "./statistics-delta";
import { maxBy, upperFirst } from "es-toolkit";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { formatLevel } from "@lootlog/domain/profession";
import type { UserKillAnalyticsResponseDto } from "@lootlog/client/main";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import { StatsLeaderboardNpcMedia } from "@/components/common/stats-leaderboard-npc-media";
import type { StatisticsSearch } from "./statistics-search";

export const STATISTICS_PREVIEW_SIZE = 5;

type StatisticsTopNpcsProps = {
  canCompare: boolean;
  npcs: UserKillAnalyticsResponseDto["npcs"];
  search: StatisticsSearch;
};

export function StatisticsTopNpcs({
  npcs,
  search,
  canCompare,
}: StatisticsTopNpcsProps) {
  const { t } = useTranslation();
  const growth = canCompare ? maxBy(npcs, (npc) => npc.deltaKills) : undefined;

  return (
    <StatsLeaderboardSection
      emptyScene="hunt"
      title={t("statistics.ranking")}
      emptyMessage={npcs.length ? undefined : t("statistics.noData")}
      actions={
        <ChevronLink
          render=<Link
            to="/@me/statistics"
            search={{ ...search, tab: "monsters" }}
          />
        >
          {t("statistics.allMonsters")}
        </ChevronLink>
      }
    >
      {npcs.map((npc, index) => (
        <StatsLeaderboardRow
          key={`${npc.world}:${npc.npcId}`}
          rank={index + 1}
          media={
            npc.npcIcon && <StatsLeaderboardNpcMedia npc={npcTileData(npc)} />
          }
          title={
            <span className="flex items-center gap-2">
              <span className="truncate">{npc.npcName}</span>
              {npc === growth && npc.deltaKills > 0 && (
                <span className="shrink-0" title={t("statistics.topGrowth")}>
                  <span className="sr-only">{t("statistics.topGrowth")} </span>
                  <StatisticsDelta
                    delta={npc.deltaKills}
                    percent={null}
                    className="text-xs text-signal-ready"
                  />
                </span>
              )}
            </span>
          }
          subtitle={`${t(`npcType.${npc.npcType}`)} · ${t("kills.level", { level: formatLevel(npc.npcLvl, npc.npcProf) })} · ${upperFirst(npc.world)}`}
          value={npc.totalKills}
        />
      ))}
    </StatsLeaderboardSection>
  );
}
