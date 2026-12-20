import { StatisticsActivitySkeleton } from "./statistics-activity-skeleton";
import { StatisticsOverviewSkeleton } from "./statistics-overview-skeleton";
import type { StatisticsSearch } from "./statistics-search";
import { StatisticsTableSkeleton } from "./statistics-table-skeleton";

export function StatisticsTabSkeleton({
  tab,
}: {
  tab: StatisticsSearch["tab"];
}) {
  if (tab === "overview") return <StatisticsOverviewSkeleton />;

  if (tab === "monsters") return <StatisticsTableSkeleton tab="monsters" />;

  return <StatisticsActivitySkeleton />;
}
