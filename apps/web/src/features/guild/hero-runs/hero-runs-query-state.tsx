import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { HeroRunsSkeleton } from "./hero-runs-skeleton";

type HeroRunsQueryStateProps = {
  query: Parameters<typeof StatisticsQueryState>[0]["query"];
  children: ReactNode;
};

export const HeroRunsQueryState = ({
  query,
  children,
}: HeroRunsQueryStateProps) => {
  const { t } = useTranslation();

  return (
    <StatisticsQueryState
      query={query}
      errorMessage={t("heroRuns.loadError")}
      loading={<HeroRunsSkeleton />}
    >
      {children}
    </StatisticsQueryState>
  );
};
