import { ChartSection } from "@/components/common/chart-section";
import { useTranslation } from "react-i18next";
import { lazy, Suspense, type ComponentProps } from "react";
import { KillAnalyticsTrendSkeleton } from "./kill-analytics-trend-skeleton";

const Content = lazy(() =>
  import("./kill-analytics-trend-content").then((module) => ({
    default: module.KillAnalyticsTrend,
  })),
);

export function KillAnalyticsTrend(props: ComponentProps<typeof Content>) {
  const { t } = useTranslation();

  if (!props.data.length && !props.emptyMessage)
    return (
      <ChartSection
        title={props.title}
        description={props.description}
        emptyMessage={t("statistics.noData")}
      >
        {null}
      </ChartSection>
    );

  return (
    <Suspense
      fallback={
        <KillAnalyticsTrendSkeleton
          title={props.title}
          description={props.description}
        />
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
