import { useTranslation } from "react-i18next";
import { KillStatsOverview } from "@/components/common/kill-analytics/kill-stats-overview";
import { KillAnalyticsTrend } from "@/components/common/kill-analytics/kill-analytics-trend";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import { upperFirst } from "es-toolkit";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Link, useNavigate } from "@tanstack/react-router";
import type { StatisticsTabProps } from "./statistics-content";
import { toNpcType } from "./statistics-search";
import { StatisticsDelta } from "./statistics-delta";
import { StatisticsTopNpcs } from "./statistics-top-npcs";
import { StatisticsTopLegends } from "./statistics-top-legends";
import { StatisticsWorldsSection } from "./statistics-worlds-section";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";

export function StatisticsOverview({
  data,
  search,
  canCompare,
}: StatisticsTabProps) {
  const { t } = useTranslation();
  const navigate = useNavigate({ from: "/@me/statistics" });
  const { overview, comparison } = data;
  const worlds = data.worlds.filter((world) => world.totalKills > 0);

  const singleWorld =
    worlds.length === 1 && !search.world ? worlds[0] : undefined;

  return (
    <>
      <KillStatsOverview
        total={overview.totalKills}
        totalDetail={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {singleWorld && (
              <ChevronLink
                className="h-6"
                render=<Link
                  to="/@me/statistics"
                  search={{ ...search, world: singleWorld.world }}
                />
              >
                {upperFirst(singleWorld.world)}
                {canCompare &&
                  singleWorld.deltaKills !== comparison.deltaKills && (
                    <StatisticsDelta
                      delta={singleWorld.deltaKills}
                      percent={singleWorld.deltaPercent}
                    />
                  )}
              </ChevronLink>
            )}
            {canCompare ? (
              <>
                <StatisticsDelta
                  delta={comparison.deltaKills}
                  percent={comparison.deltaPercent}
                />
                {t("statistics.versusPrevious", { days: search.days })}
              </>
            ) : (
              t("statistics.comparisonUnavailable")
            )}
          </span>
        }
        types={TRACKABLE_NPC_TYPES.flatMap((type) => {
          const kills =
            data.types.find((entry) => entry.npcType === type)?.totalKills ?? 0;

          return type === "ELITE3" && kills === 0 ? [] : [{ type, kills }];
        })}
        onSelectType={(type) =>
          void navigate({
            search: (current) => ({
              ...current,
              tab: "monsters",
              npcType: toNpcType(type),
            }),
          })
        }
      />
      <StatsSectionColumns
        className={
          worlds.length > 1 ? "xl:grid-cols-3 xl:*:first:col-span-2" : undefined
        }
      >
        <KillAnalyticsTrend title={t("statistics.daily")} data={data.daily} />
        {worlds.length > 1 && (
          <StatisticsWorldsSection
            canCompare={canCompare}
            worlds={worlds}
            search={search}
          />
        )}
      </StatsSectionColumns>
      <StatsSectionColumns fill className="xl:grid-cols-2">
        <StatisticsTopNpcs
          canCompare={canCompare}
          npcs={data.npcs}
          search={search}
        />
        <StatisticsTopLegends search={search} />
      </StatsSectionColumns>
    </>
  );
}
