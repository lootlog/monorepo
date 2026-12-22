import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { ResultsSurface } from "@/components/common/results-surface";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { HeroRunsSkeleton } from "./hero-runs-skeleton";

type HeroRunsSurfaceProps = {
  query: Parameters<typeof StatisticsQueryState>[0]["query"];
  search: string;
  onSearch: (search: string) => void;
  children: ReactNode;
};

export const HeroRunsSurface = ({
  query,
  search,
  onSearch,
  children,
}: HeroRunsSurfaceProps) => {
  const { t } = useTranslation();

  return (
    <ResultsSurface
      search={
        <KillStatsSearch
          value={search}
          placeholder={t("heroSightings.searchPlaceholder")}
          onChange={onSearch}
        />
      }
      filtersLabel={t("heroRuns.filtersLabel")}
    >
      <StatisticsQueryState
        query={query}
        errorMessage={t("heroRuns.loadError")}
        loading={<HeroRunsSkeleton />}
      >
        {children}
      </StatisticsQueryState>
    </ResultsSurface>
  );
};
