import { useTranslation } from "react-i18next";
import { useGetUserKillActivity } from "@lootlog/client/main";
import { ChartSection } from "@/components/common/chart-section";
import { StatisticsDelta } from "./statistics-delta";
import { StatisticsWeekChart } from "./statistics-week-chart";
import { summarizeWeeks } from "./summarize-weeks";

type StatisticsWeeksProps = {
  world: string | undefined;
  characterId: string | undefined;
};

export function StatisticsWeeks({ world, characterId }: StatisticsWeeksProps) {
  const { t } = useTranslation();

  const activity = useGetUserKillActivity(
    world ? { world, characterId } : undefined,
    { query: { staleTime: 60_000 } },
  );

  const weeks =
    !activity.isError && activity.data && summarizeWeeks(activity.data.daily);

  const totals =
    weeks && weeks.currentKills !== null && weeks.previousKills !== null
      ? { current: weeks.currentKills, previous: weeks.previousKills }
      : null;

  const delta = totals ? totals.current - totals.previous : 0;

  return (
    <ChartSection
      emptyScene="history"
      title={t("statistics.weeks")}
      description={
        totals
          ? t("statistics.weeksSummary", {
              count: totals.current,
              previous: t("statistics.count", { count: totals.previous }),
            })
          : weeks && weeks.isMonday
            ? t("statistics.weeksMonday")
            : weeks
              ? t("statistics.weeksIncomplete")
              : undefined
      }
      actions={
        totals && (
          <StatisticsDelta
            delta={delta}
            percent={totals.previous ? (delta / totals.previous) * 100 : null}
          />
        )
      }
      loadingDescription
      isLoading={activity.isPending}
      emptyMessage={
        activity.isError
          ? t("statistics.loadError")
          : weeks
            ? undefined
            : t("statistics.noData")
      }
    >
      {weeks && <StatisticsWeekChart days={weeks.days} />}
    </ChartSection>
  );
}
