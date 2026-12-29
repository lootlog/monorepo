import { LootSurface } from "@/components/common/legendary-loot/loot-surface";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { StatsTileNumber } from "@lootlog/ui/components/stats-tile-number";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import type { LootStatsResponseDtoOverview } from "@lootlog/client/main";
import { Crown, Layers, Package, Sword } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatNumber, formatShare } from "@lootlog/domain/locale";

type LootOverviewCardsProps = {
  data?: LootStatsResponseDtoOverview;
  caughtLegendaryItems?: number;
  isLoading?: boolean;
};

export const LootOverviewCards = ({
  data,
  caughtLegendaryItems,
  isLoading = false,
}: LootOverviewCardsProps) => {
  const { t } = useTranslation();
  const totalLoots = data?.totalLoots ?? 0;
  const totalItems = data?.totalItems ?? 0;

  const itemShare = (count: number) =>
    t("loots.stats.overview.itemShare", {
      value: formatShare(totalItems > 0 ? count / totalItems : 0),
    });

  const kpis = [
    {
      key: "totalLoots",
      icon: Package,
      value: totalLoots,
      detail: t("loots.stats.overview.totalLootsDetail"),
    },
    {
      key: "totalItems",
      icon: Layers,
      value: totalItems,
      detail: t("loots.stats.overview.itemsPerLoot", {
        value: formatNumber(
          totalLoots > 0 ? Math.round((totalItems / totalLoots) * 10) / 10 : 0,
        ),
      }),
    },
    {
      key: "legendaryItems",
      icon: Crown,
      value: data?.legendaryItems ?? 0,
      detail:
        caughtLegendaryItems === undefined
          ? itemShare(data?.legendaryItems ?? 0)
          : t("loots.stats.overview.caught", { count: caughtLegendaryItems }),
    },
    {
      key: "heroicItems",
      icon: Sword,
      value: data?.heroicItems ?? 0,
      detail: itemShare(data?.heroicItems ?? 0),
    },
  ] as const;

  return (
    <StatsTileGrid layout="summary" className="lg:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi) => {
        const legendary =
          !isLoading && kpi.key === "legendaryItems" && kpi.value > 0;

        const tile = (
          <StatsTile
            key={kpi.key}
            className={legendary ? "h-full" : undefined}
            icon={kpi.icon}
            label={t(`loots.stats.overview.${kpi.key}`)}
            value={
              isLoading ? (
                <Skeleton className="h-7 w-24 max-w-full" />
              ) : (
                <StatsTileNumber value={kpi.value} />
              )
            }
            detail={isLoading ? <Skeleton className="h-4 w-16" /> : kpi.detail}
          />
        );

        return legendary ? (
          <LootSurface
            key={kpi.key}
            data-slot="legend-total"
            decoration="counter"
            legendaryId={kpi.value}
            className="min-w-0"
          >
            {tile}
          </LootSurface>
        ) : (
          tile
        );
      })}
    </StatsTileGrid>
  );
};
