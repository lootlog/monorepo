import { ResultsSurface } from "@/components/common/results-surface";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import {
  KillStatsFilters,
  type KillStatsFiltersProps,
} from "@/features/kills/components/kill-stats-filters";
import { KillStatsStackedFilters } from "@/features/kills/components/kill-stats-stacked-filters";
import { countActiveKillStatsFilters } from "@/features/kills/components/count-active-kill-stats-filters";
import { useTranslation } from "react-i18next";
import type { ComponentProps } from "react";
import { StatsFilterActions } from "./stats-filter-actions";

type StatsResultsSurfaceProps = Pick<
  ComponentProps<typeof ResultsSurface>,
  "children" | "toolbarMeta" | "footer" | "scrollResetKey"
> & {
  filters: KillStatsFiltersProps;
  search: string;
  placeholder: string;
  onSearch: (value: string) => void;
  onClear: () => void;
};

export function StatsResultsSurface({
  filters,
  search,
  placeholder,
  onSearch,
  onClear,
  ...surface
}: StatsResultsSurfaceProps) {
  const { t } = useTranslation();
  const activeCount = countActiveKillStatsFilters(filters);

  return (
    <ResultsSurface
      {...surface}
      search={
        <KillStatsSearch
          value={search}
          placeholder={placeholder}
          onChange={onSearch}
        />
      }
      filters={
        <StatsFilterActions activeCount={activeCount} onClear={onClear}>
          <KillStatsFilters {...filters} />
        </StatsFilterActions>
      }
      stackedFilters={<KillStatsStackedFilters {...filters} />}
      activeFilterCount={activeCount}
      clearFiltersLabel={t("kills.filters.clear")}
      onClearFilters={onClear}
      filtersLabel={t("kills.filters.title")}
    />
  );
}
