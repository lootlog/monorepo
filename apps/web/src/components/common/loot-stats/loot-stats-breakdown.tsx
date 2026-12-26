import type { LootStatsResponseDto } from "@lootlog/client/main";
import { lazy, Suspense } from "react";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";
import { LootTimelineChartSkeleton } from "./loot-timeline-chart-skeleton";
import { LootTopNpcs } from "./loot-top-npcs";

const LootTimelineChart = lazy(() =>
  import("./loot-timeline-chart").then((module) => ({
    default: module.LootTimelineChart,
  })),
);

type LootStatsBreakdownProps = {
  data?: Pick<LootStatsResponseDto, "timeline" | "topNpcs">;
  hourly?: boolean;
  isLoading?: boolean;
};

export function LootStatsBreakdown({
  data,
  hourly,
  isLoading,
}: LootStatsBreakdownProps) {
  return (
    <StatsSectionColumns className="xl:grid-cols-[minmax(0,3fr)_minmax(24rem,2fr)]">
      <Suspense fallback={<LootTimelineChartSkeleton />}>
        <LootTimelineChart
          data={data?.timeline}
          hourly={hourly}
          isLoading={isLoading}
        />
      </Suspense>
      <LootTopNpcs data={data?.topNpcs} isLoading={isLoading} />
    </StatsSectionColumns>
  );
}
