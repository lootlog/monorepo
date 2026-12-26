import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Inbox } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LootStatsResponseDto } from "@lootlog/client/main";
import { lazy, Suspense, type ReactNode } from "react";
import "../ranking-previews.css";
import { LootTimelineChartSkeleton } from "./loot-timeline-chart-skeleton";
import { LootTopNpcs } from "./loot-top-npcs";

const LootTimelineChart = lazy(() =>
  import("./loot-timeline-chart").then((module) => ({
    default: module.LootTimelineChart,
  })),
);

type LootStatsBreakdownProps = {
  data?: Pick<LootStatsResponseDto, "timeline" | "topNpcs" | "overview">;
  children: ReactNode;
  hourly?: boolean;
  isLoading?: boolean;
};

export function LootStatsBreakdown({
  children,
  data,
  hourly,
  isLoading,
}: LootStatsBreakdownProps) {
  const { t } = useTranslation();

  if (!isLoading && data?.overview.totalLoots === 0) {
    return (
      <EmptyState
        scene="loot"
        icon={Inbox}
        title={t("loots.stats.topContributors.noData")}
      />
    );
  }

  return (
    <>
      <Suspense fallback={<LootTimelineChartSkeleton />}>
        <LootTimelineChart
          data={data?.timeline}
          hourly={hourly}
          isLoading={isLoading}
        />
      </Suspense>
      <div className="ranking-previews loot-rankings">
        <LootTopNpcs data={data?.topNpcs} isLoading={isLoading} />
        {children}
      </div>
    </>
  );
}
