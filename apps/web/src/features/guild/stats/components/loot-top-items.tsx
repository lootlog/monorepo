import { LeaderboardPreview } from "@/components/common/leaderboard-preview";
import { ItemImage } from "@lootlog/ui/components/item-image";
import type { LootStatsResponseDtoTopItemsItem } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { LEADERBOARD_SIZE } from "@/components/common/stats-leaderboard-section";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";

type LootTopItemsProps = {
  data?: LootStatsResponseDtoTopItemsItem[];
  isLoading?: boolean;
};

export const LootTopItems = ({ data, isLoading }: LootTopItemsProps) => {
  const { t } = useTranslation();
  const items = data?.slice(0, LEADERBOARD_SIZE) ?? [];

  return (
    <LeaderboardPreview
      emptyScene="loot"
      title={t("loots.stats.topItems.title")}
      isLoading={isLoading}
      emptyMessage={t("loots.stats.topItems.noData")}
    >
      {items.map((item, index) => (
        <StatsLeaderboardRow
          key={item.itemId}
          rank={index + 1}
          media={
            <ItemImage
              className="pointer-events-none"
              rarity={item.rarity}
              icon={item.icon}
            />
          }
          title={item.name}
          value={item.count}
        />
      ))}
    </LeaderboardPreview>
  );
};
