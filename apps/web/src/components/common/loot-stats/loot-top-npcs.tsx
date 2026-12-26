import type { LootStatsResponseDtoTopNpcsItem } from "@lootlog/client/main";
import { formatNumber } from "@lootlog/domain/locale";
import { formatLevel } from "@lootlog/domain/profession";
import { useTranslation } from "react-i18next";
import { LeaderboardPreview } from "@/components/common/leaderboard-preview";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";

type LootTopNpcsProps = {
  data?: LootStatsResponseDtoTopNpcsItem[];
  isLoading?: boolean;
};

export function LootTopNpcs({ data = [], isLoading }: LootTopNpcsProps) {
  const { t } = useTranslation();

  return (
    <LeaderboardPreview
      title={t("loots.stats.topNpcs.title")}
      emptyScene="map"
      isLoading={isLoading}
      emptyMessage={t("loots.stats.topNpcs.noData")}
    >
      {data.map((npc, index) => (
        <StatsLeaderboardRow
          key={JSON.stringify([
            npc.npcId,
            npc.name,
            npc.lvl,
            npc.type,
            npc.icon,
          ])}
          rank={index + 1}
          title={
            <>
              {npc.name}
              {npc.lvl !== null && (
                <span className="ml-1 text-xs text-muted-foreground">
                  ({formatLevel(npc.lvl)})
                </span>
              )}
            </>
          }
          subtitle={t("loots.stats.topNpcs.counts", {
            legendary: formatNumber(npc.byRarity.LEGENDARY ?? 0),
            heroic: formatNumber(npc.byRarity.HEROIC ?? 0),
          })}
          value={npc.count}
        />
      ))}
    </LeaderboardPreview>
  );
}
