import { Skeleton } from "@lootlog/ui/components/skeleton";
import { WeeklyActivityHeatmap } from "@/components/common/activity-heatmap/weekly-activity-heatmap";
import { formatIsoWeekday } from "@/components/common/kill-analytics/format-statistics-date";
import { summarizeActivityDistributions } from "@/components/common/kill-analytics/summarize-activity-distributions";
import { BandSection } from "@lootlog/ui/components/band-section";
import type { GuildKillStatsResponseDtoHourlyWeekdayItem } from "@lootlog/client/main";
import { maxBy } from "es-toolkit";
import { useId } from "react";
import { useTranslation } from "react-i18next";

type KillStatsActivityProps = {
  title: string;
} & (
  | { isLoading: true; cells?: never }
  | { isLoading?: false; cells: GuildKillStatsResponseDtoHourlyWeekdayItem[] }
);

export const KillStatsActivity = ({
  cells = [],
  isLoading,
  title,
}: KillStatsActivityProps) => {
  const { t } = useTranslation();
  const id = useId();
  const { hourly, weekdays } = summarizeActivityDistributions(cells);
  const topHour = maxBy(hourly, (entry) => entry.kills);
  const topWeekday = maxBy(weekdays, (entry) => entry.kills);

  return (
    <BandSection
      id={id}
      title={title}
      description={
        isLoading || !topHour?.kills || !topWeekday?.kills
          ? undefined
          : t("kills.activity.summary", {
              weekday: formatIsoWeekday(topWeekday.weekday),
              hour: `${topHour.hour}:00`,
            })
      }
      wide
    >
      {isLoading && <Skeleton className="h-5 w-3/4 max-w-md" />}
      <WeeklyActivityHeatmap
        isLoading={isLoading}
        cells={cells}
        label={title}
      />
    </BandSection>
  );
};
