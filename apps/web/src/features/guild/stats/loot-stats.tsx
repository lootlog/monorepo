import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useGetLootStats } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";

import { StatsComputedAt } from "@/components/common/stats-computed-at";
import { LootOverviewCards } from "@/components/common/loot-stats/loot-overview-cards";
import { LootStatsFilterBar } from "./components/loot-stats-filter-bar";
import { LootTopContributors } from "./components/loot-top-contributors";
import { LootTopItems } from "./components/loot-top-items";
import { LootStatsBreakdown } from "@/components/common/loot-stats/loot-stats-breakdown";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";
import { useLootStatsSettings } from "./hooks/use-loot-stats-settings";
import { buildLootStatsParams } from "./utils/build-stats-query-params";

export const LootStats = () => {
  const { t } = useTranslation();
  const guildId = useGuildId();

  const { settings, setPeriod, setExcludeColossus, resetFilters } =
    useLootStatsSettings();

  const lootStatsParams = buildLootStatsParams(settings);

  const query = useGetLootStats({ guildId: guildId ?? "" }, lootStatsParams, {
    query: {
      enabled: Boolean(guildId),
    },
  });

  const { data, isPending: isLoading } = query;

  const content = (
    <>
      <LootOverviewCards data={data?.overview} isLoading={isLoading} />
      <LootStatsBreakdown
        data={data}
        isLoading={isLoading}
        hourly={settings.period === "24h" || settings.period === "3d"}
      />
      <StatsSectionColumns fill className="xl:grid-cols-2">
        <LootTopContributors
          data={data?.topContributors}
          isLoading={isLoading}
        />
        <LootTopItems data={data?.topItems} isLoading={isLoading} />
      </StatsSectionColumns>
    </>
  );

  return (
    <div>
      <h1 className="sr-only">{t("common.stats.loots")}</h1>
      <LootStatsFilterBar
        toolbarMeta={
          <StatsComputedAt
            computedAt={data?.computedAt}
            isLoading={isLoading}
          />
        }
        period={settings.period}
        excludeColossus={settings.excludeColossus}
        onPeriodChange={setPeriod}
        onExcludeColossusChange={setExcludeColossus}
        onClearFilters={resetFilters}
      />

      <StatisticsQueryState query={query} loading={content}>
        {content}
      </StatisticsQueryState>
    </div>
  );
};
