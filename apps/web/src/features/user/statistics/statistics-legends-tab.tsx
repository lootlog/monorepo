import { StatisticsTableSkeleton } from "./statistics-table-skeleton";
import { cn } from "cn";
import { useNavigate } from "@tanstack/react-router";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import type { StatisticsSearch } from "./statistics-search";
import { StatisticsLegendsTable } from "./statistics-legends-table";
import { useStatisticsLootStats } from "./use-statistics-loot-stats";
import { useStatisticsSort } from "./use-statistics-sort";
import { statisticsMatcher } from "./statistics-query";

export function StatisticsLegendsTab({ search }: { search: StatisticsSearch }) {
  const matches = statisticsMatcher(search.q);
  const navigate = useNavigate({ from: "/@me/statistics" });
  const query = useStatisticsLootStats(search);
  const { sort, onSortChange } = useStatisticsSort("legends", search);

  return (
    <div className={cn(query.isError && !query.data && "p-3")}>
      <StatisticsQueryState
        query={query}
        loading={
          <StatisticsTableSkeleton
            tab="legends"
            showCharacters={!search.characterId}
          />
        }
      >
        {query.data && (
          <StatisticsLegendsTable
            legends={query.data.legends.filter((legend) =>
              matches(legend.name, legend.npc.name),
            )}
            onClearSearch={
              search.q?.trim()
                ? () =>
                    void navigate({
                      search: (current) => ({ ...current, q: undefined }),
                    })
                : undefined
            }
            showCharacters={!search.characterId}
            sort={sort}
            onSortChange={onSortChange}
          />
        )}
      </StatisticsQueryState>
    </div>
  );
}
