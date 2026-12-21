import {
  functionalUpdate,
  type SortingState,
  type Updater,
} from "@tanstack/react-table";
import type { StatisticsSort } from "./statistics-search";

export type StatisticsSortValue = { field: StatisticsSort; asc: boolean };

export const sortStatisticsRows = <T>(
  rows: readonly T[],
  value: (row: T) => number,
  asc: boolean,
) =>
  [...rows].sort(
    (left, right) => (asc ? 1 : -1) * (value(left) - value(right)),
  );

export type StatisticsSortColumn = readonly [StatisticsSort, string];

export const statisticsTableSorting = (
  sort: StatisticsSortValue,
  columns: readonly StatisticsSortColumn[],
  onSortChange: (sort: StatisticsSortValue) => void,
) => {
  const columnId =
    columns.find(([field]) => field === sort.field)?.[1] ?? columns[0]?.[1];

  const sorting: SortingState = columnId
    ? [{ id: columnId, desc: !sort.asc }]
    : [];

  const onSortingChange = (updater: Updater<SortingState>) => {
    const [next] = functionalUpdate(updater, sorting);
    const field = columns.find(([, id]) => id === next?.id)?.[0];

    if (next && field) onSortChange({ field, asc: !next.desc });
  };

  return { state: { sorting }, onSortingChange };
};
