import type { ReactNode } from "react";
import { FiltersAside } from "./filters-aside";
import { FiltersSheet } from "./filters-sheet";

type SearchPageProps = {
  title: string;
  filterCount: number;
  filters: ReactNode;
  toolbar: ReactNode;
  children: ReactNode;
};

export function SearchPage({
  title,
  filterCount,
  filters,
  toolbar,
  children,
}: SearchPageProps) {
  return (
    <div className="grid items-start md:grid-cols-[17rem_minmax(0,1fr)]">
      <FiltersAside count={filterCount}>{filters}</FiltersAside>

      <div className="flex min-w-0 flex-col gap-4 py-6 md:pl-6">
        <h1 className="sr-only">{title}</h1>

        <div className="flex flex-wrap items-center gap-2">
          {toolbar}
          <FiltersSheet count={filterCount}>{filters}</FiltersSheet>
        </div>
        {children}
      </div>
    </div>
  );
}
