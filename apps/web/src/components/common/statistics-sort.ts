import {
  functionalUpdate,
  type SortingState,
  type Updater,
} from "@tanstack/react-table";

export type StatsSort<Field extends string> = { field: Field; asc: boolean };

export const sortStatisticsRows = <T>(
  rows: readonly T[],
  value: (row: T) => number,
  asc: boolean,
) =>
  [...rows].sort(
    (left, right) => (asc ? 1 : -1) * (value(left) - value(right)),
  );

export const statisticsTableSorting = <Field extends string>(
  sort: StatsSort<Field>,
  columns: readonly (readonly [Field, string])[],
  onSortChange: (sort: StatsSort<Field>) => void,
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
