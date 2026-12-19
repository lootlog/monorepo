import { DashboardActivitySkeleton } from "./dashboard-activity-skeleton";
import { useState, type CSSProperties } from "react";
import "./dashboard-activity.css";
import { useTranslation } from "react-i18next";
import { useGetUserKillActivity } from "@lootlog/client/main";
import { useGetMyOnlineActivity } from "@lootlog/client/activity";
import { AnimatedToggleGroup } from "@lootlog/ui/components/animated-toggle-group";
import { BandSection } from "@lootlog/ui/components/band-section";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { ActivityHeatmap } from "@/components/common/activity-heatmap/activity-heatmap";
import {
  calendarOffset,
  calendarRange,
} from "@/components/common/activity-heatmap/activity-calendar";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { useFormatOnlineDuration } from "@/utils/date/format-duration";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { Schema } from "effect";

const ActivityMode = Schema.Literals(["online", "kills"]);

type ActivityMode = typeof ActivityMode.Type;

export function DashboardActivity() {
  const { t } = useTranslation();
  const formatOnlineDuration = useFormatOnlineDuration();

  const [mode, setMode] = useLocalStorage<ActivityMode>(
    "lootlog:dashboard:activity-mode",
    "online",
    ActivityMode,
  );

  const [range] = useState(() => calendarRange(new Date(), 112));

  const calendarStyle: CSSProperties & { "--activity-weeks": number } = {
    containerType: "inline-size",
    "--activity-weeks": Math.ceil((112 + calendarOffset(range.from)) / 7),
  };

  const online = useGetMyOnlineActivity(range, {
    query: { enabled: mode === "online", staleTime: 60_000 },
  });

  const kills = useGetUserKillActivity(undefined, {
    query: { enabled: mode === "kills", staleTime: 60_000 },
  });

  const isInRange = ({ date }: { date: string }) =>
    date >= range.from && date <= range.to;

  return (
    <div className="w-full" style={calendarStyle}>
      <BandSection
        id="dashboard-activity"
        title={t("statistics.activity")}
        tiled
        trailing=<AnimatedToggleGroup
          size="sm"
          label={t("statistics.activity")}
          value={mode}
          onValueChange={setMode}
          options={[
            { value: "online", label: t("statistics.online") },
            { value: "kills", label: t("statistics.kills") },
          ]}
        />
      >
        <div
          className={cn(
            "dashboard-activity-content flex min-h-0 flex-col overflow-y-auto py-4 custom-scrollbar",
            LIST_TILE_INSET_CLASS,
          )}
        >
          {mode === "online" ? (
            <StatisticsQueryState
              query={online}
              compact
              loading=<DashboardActivitySkeleton />
            >
              {online.data && (
                <>
                  {online.data.status === "stale" && (
                    <p
                      role="status"
                      className="mb-3 text-sm text-muted-foreground"
                    >
                      {t("statistics.onlineStale")}
                    </p>
                  )}
                  <ActivityHeatmap
                    fill
                    showDetails={false}
                    unknownDisplay="lowest"
                    days={online.data.days.flatMap((day) =>
                      isInRange(day)
                        ? [
                            {
                              date: day.date,
                              value: day.onlineSeconds,
                              worlds: day.worlds,
                              worldsComplete: day.worldsComplete,
                              partial: day.partial,
                            },
                          ]
                        : [],
                    )}
                    label={t("statistics.online")}
                    formatValue={formatOnlineDuration}
                  />
                </>
              )}
            </StatisticsQueryState>
          ) : (
            <StatisticsQueryState
              query={kills}
              compact
              loading=<DashboardActivitySkeleton />
            >
              {kills.data && (
                <ActivityHeatmap
                  fill
                  showDetails={false}
                  unknownDisplay="lowest"
                  days={kills.data.daily.flatMap((day) =>
                    isInRange(day)
                      ? [
                          {
                            date: day.date,
                            value: day.kills,
                            worlds: day.worlds,
                            worldsComplete: true,
                            partial: day.partial,
                          },
                        ]
                      : [],
                  )}
                  label={t("statistics.kills")}
                  formatValue={(value) =>
                    t("statistics.count", { count: value })
                  }
                />
              )}
            </StatisticsQueryState>
          )}
        </div>
      </BandSection>
    </div>
  );
}
