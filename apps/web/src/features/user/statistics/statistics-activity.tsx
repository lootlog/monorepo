import { StatisticsTilesSkeleton } from "./statistics-tiles-skeleton";
import { useTranslation } from "react-i18next";
import { useGetMyOnlineActivity } from "@lootlog/client/activity";
import { ChartSection } from "@/components/common/chart-section";
import { KillStatsActivity } from "@/components/common/kill-analytics/kill-stats-activity";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";
import type { StatisticsTabProps } from "./statistics-content";
import { StatisticsPlayTimeChart } from "./statistics-play-time-chart";
import { StatisticsPlayTimeTiles } from "./statistics-play-time-tiles";
import { StatisticsWeeks } from "./statistics-weeks";
import { summarizePlayTime } from "./summarize-play-time";
import { useFormatOnlineDuration } from "@/utils/date/format-duration";
import { calendarRange } from "@/components/common/activity-heatmap/activity-calendar";

export function StatisticsActivity({
  data,
  search,
  stale: killsStale,
}: StatisticsTabProps) {
  const { t } = useTranslation();

  const online = useGetMyOnlineActivity(
    {
      ...calendarRange(new Date(data.meta.endDate), search.days),
      world: search.world,
    },
    { query: { staleTime: 60_000 } },
  );

  const formatOnlineDuration = useFormatOnlineDuration();

  const available =
    !online.isError &&
    online.data !== undefined &&
    online.data.status !== "unavailable";

  const days = (online.data?.days ?? []).map((day) =>
    search.world && !day.worldsComplete ? { ...day, onlineSeconds: null } : day,
  );

  const playTime = summarizePlayTime(days, killsStale ? [] : data.daily);

  const stale = online.data?.status === "stale";

  return (
    <>
      {online.isPending ? (
        <StatisticsTilesSkeleton />
      ) : (
        <StatisticsPlayTimeTiles
          playTime={playTime}
          available={available && !stale}
          world={search.world}
          characterSelected={Boolean(search.characterId)}
          formatDuration={formatOnlineDuration}
        />
      )}
      <StatsSectionColumns className="xl:grid-cols-3 xl:*:first:col-span-2">
        <ChartSection
          title={t("statistics.onlineTitle")}
          description={stale ? t("statistics.onlineStale") : undefined}
          isLoading={online.isPending}
          emptyMessage={
            online.isError
              ? t("statistics.loadError")
              : available && playTime.totalSeconds !== null
                ? undefined
                : available
                  ? t("statistics.unknown")
                  : t("statistics.onlineUnavailable")
          }
        >
          <StatisticsPlayTimeChart
            points={playTime.points}
            formatDuration={formatOnlineDuration}
          />
        </ChartSection>
        <KillStatsActivity
          cells={data.hourlyWeekday}
          title={t("statistics.whenYouKill")}
        />
      </StatsSectionColumns>
      <StatisticsWeeks world={search.world} characterId={search.characterId} />
    </>
  );
}
