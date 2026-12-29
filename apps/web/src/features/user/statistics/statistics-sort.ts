import type { StatsSort } from "@/components/common/statistics-sort";
import type { StatisticsSort } from "./statistics-search";

export type StatisticsSortValue = StatsSort<StatisticsSort>;

export type StatisticsSortColumn = readonly [StatisticsSort, string];
