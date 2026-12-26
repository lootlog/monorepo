import { EmptyState } from "@lootlog/ui/components/empty-state";
import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import type {
  EventActivityReport,
  GetEventActivityReportPathParameters,
} from "@lootlog/client/main";
import { formatDuration } from "@/utils/date/format-duration";
import { EMPTY_VALUE } from "@/constants/empty-value";

export function ActivityLocations({
  report,
  view,
  params,
}: {
  report: EventActivityReport;
  view: "maps" | "targets";
  params: GetEventActivityReportPathParameters;
}) {
  const { t } = useTranslation();

  if (!report[view].length)
    return (
      <EmptyState
        compact
        scene="map"
        icon={MapPin}
        title={t("events.contributions.emptyCoverage")}
      />
    );

  if (view === "targets")
    return (
      <>
        <p className="text-muted-foreground">
          {t("events.contributions.targetHelp")}
        </p>
        {report.targets.map((row) => (
          <div
            key={row.heroId}
            className="grid items-center gap-2 border-t pt-3 tabular-nums wrap-anywhere sm:grid-cols-2 xl:grid-cols-6"
          >
            <ChevronLink
              className="max-w-full"
              render={
                <Link
                  to="/$guildId/events/$eventId/heroes/$heroId/kills"
                  params={{ ...params, heroId: row.heroId }}
                />
              }
            >
              <span className="truncate">{row.name}</span>
            </ChevronLink>
            {(["kills", "effort", "cancelled", "unresolved"] as const).map(
              (field) => (
                <span key={field}>
                  {t("events.contributions." + field)} · {row[field]}
                </span>
              ),
            )}
            <span>
              {t("events.contributions.peakMaps")} ·{" "}
              {row.peakSamples ? row.peakMaps : EMPTY_VALUE}
              <span className="block text-muted-foreground">
                {t("events.contributions.recorded", {
                  count: row.peakSamples,
                  windows: row.kills + row.effort,
                })}
              </span>
            </span>
          </div>
        ))}
      </>
    );

  const maps = [...report.maps].sort(
    (a, b) => b.gaps - a.gaps || b.uncoveredSeconds - a.uncoveredSeconds,
  );

  return (
    <>
      <p className="text-muted-foreground">
        {t("events.contributions.gapNote")}
      </p>
      {maps.map((row) => (
        <div
          key={row.mapId}
          className="grid items-center gap-2 border-t pt-3 tabular-nums wrap-anywhere sm:grid-cols-2 xl:grid-cols-5"
        >
          <div>
            {row.worstKillId ? (
              <ChevronLink
                className="max-w-full"
                render={
                  <Link
                    to="/$guildId/events/$eventId/heroes/$heroId/kills/$killId"
                    params={{
                      ...params,
                      heroId: row.heroId,
                      killId: row.worstKillId,
                    }}
                  />
                }
              >
                <span className="truncate">{row.name}</span>
              </ChevronLink>
            ) : (
              row.name
            )}
            <p className="text-muted-foreground">{row.target}</p>
          </div>
          <span>
            {t("events.statistics.coverage")} ·{" "}
            {row.availableSeconds
              ? Math.round((row.activeSeconds / row.availableSeconds) * 100) +
                "%"
              : EMPTY_VALUE}
          </span>
          <span>
            {t("events.contributions.gapCount")} · {row.gaps}
          </span>
          <span>
            {t("events.statistics.unassigned")} ·{" "}
            {formatDuration(row.unassignedSeconds, "human")}
          </span>
          <span>
            {t("events.statistics.uncovered")} ·{" "}
            {formatDuration(row.uncoveredSeconds, "human")}
          </span>
        </div>
      ))}
    </>
  );
}
