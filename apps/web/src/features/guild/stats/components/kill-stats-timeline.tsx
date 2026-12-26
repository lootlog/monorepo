import { KillAnalyticsTrendSkeleton } from "@/components/common/kill-analytics/kill-analytics-trend-skeleton";
import type { GuildKillStatsResponseDtoTimeline } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { killTimeline } from "../utils/kill-timeline";
import { KillAnalyticsTrend } from "@/components/common/kill-analytics/kill-analytics-trend";

import {
  formatStatisticsDate,
  formatStatisticsDateHour,
} from "@/components/common/kill-analytics/format-statistics-date";
import { formatNumber } from "@lootlog/domain/locale";

import type { KilledNpcType } from "@/constants/npc";
import { AnimatedToggleGroup } from "@lootlog/ui/components/animated-toggle-group";

type KillStatsTimelineProps = {
  data?: GuildKillStatsResponseDtoTimeline;
  isLoading: boolean;
  failed: boolean;
  total: number;
  npcType: KilledNpcType;
  allTypes: boolean;
  onAllTypesChange: (all: boolean) => void;
};

export const KillStatsTimeline = ({
  data,
  isLoading,
  failed,
  total,
  npcType,
  allTypes,
  onAllTypesChange,
}: KillStatsTimelineProps) => {
  const { t } = useTranslation();

  const hourly = data?.unit === "hour";
  const title = hourly ? t("statistics.hourly") : t("statistics.daily");

  if (isLoading) return <KillAnalyticsTrendSkeleton title={title} />;

  const { points, peak, dates, untimed } = killTimeline(
    data,
    allTypes ? undefined : npcType,
    total,
  );

  const first = points[0];

  const format = hourly ? formatStatisticsDateHour : formatStatisticsDate;

  const peakDate =
    dates.length > (hourly ? 1 : 2)
      ? t(hourly ? "kills.timeline.hours" : "kills.timeline.days", {
          count: dates.length,
        })
      : dates.map(format).join(", ");

  const emptyMessage = failed
    ? t("kills.timeline.failed")
    : untimed > 0
      ? t("kills.timeline.unavailable")
      : t("statistics.noData");

  const description = (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <AnimatedToggleGroup
        size="xs"
        label={t("kills.timeline.scope")}
        value={allTypes ? "all" : "type"}
        options={[
          { value: "type", label: t(`npcType.${npcType}`) },
          { value: "all", label: t("kills.timeline.all") },
        ]}
        onValueChange={(scope) => onAllTypesChange(scope === "all")}
      />
      {peak > 0 && (
        <span
          className="inline-flex items-baseline gap-2 text-xs tabular-nums"
          role="status"
        >
          <span>{t("kills.timeline.peak", { date: peakDate })}</span>
          <strong
            data-slot="kill-peak"
            className="shrink-0 text-sm font-semibold text-foreground"
          >
            {formatNumber(peak)}
          </strong>
        </span>
      )}
      {untimed > 0 && first && peak > 0 && (
        <span className="w-full text-xs">
          {t("kills.timeline.untimed", {
            date: format(first.date),
            kills: formatNumber(untimed),
          })}
        </span>
      )}
    </div>
  );

  return (
    <KillAnalyticsTrend
      title={title}
      description={description}
      granularity={data?.unit}
      peakKills={peak}
      emptyMessage={failed || !peak ? emptyMessage : undefined}
      data={points}
    />
  );
};
