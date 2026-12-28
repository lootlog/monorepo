import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Button } from "@lootlog/ui/components/button";
import type {
  EventActivityReport,
  GetEventActivityReportPathParameters,
} from "@lootlog/client/main";
import { formatDuration } from "@/utils/date/format-duration";
import { EMPTY_VALUE } from "@/constants/empty-value";
import {
  measurement,
  type MemberMeasure,
} from "../../utils/activity-projection";

export function ActivityMembers({
  report,
  metric,
  params,
}: {
  report: EventActivityReport;
  metric: MemberMeasure;
  params: GetEventActivityReportPathParameters;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const legacy = report.unknownReliefs > 0;

  const ordered = report.members
    .map((row) => {
      const samples = measurement(row, metric, legacy);
      const value = samples === 0 ? null : row[metric];

      return { row, samples, value };
    })
    .sort(
      (a, b) =>
        (b.value ?? -1) - (a.value ?? -1) || b.row.windows - a.row.windows,
    );

  if (!ordered.length)
    return (
      <EmptyState
        compact
        scene="ranking"
        icon={Users}
        title={t("events.contributions.noMembers")}
      />
    );

  return (
    <>
      {metric !== "windows" && (
        <p className="text-xs leading-5 text-muted-foreground">
          {t("events.contributions.memberHelp")}
        </p>
      )}
      {legacy && (
        <p role="status" className="text-muted-foreground">
          {t("events.contributions.unknownReliefs", {
            count: report.unknownReliefs,
          })}
        </p>
      )}
      <ol className="divide-y border-y">
        {(expanded ? ordered : ordered.slice(0, 5)).map(
          ({ row, samples, value }) => (
            <li
              key={row.memberId}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 tabular-nums"
            >
              <ChevronLink
                render={
                  <Link
                    to="/$guildId/events/$eventId/members/$memberId"
                    params={{ ...params, memberId: String(row.memberId) }}
                  />
                }
              >
                <span className="whitespace-normal wrap-anywhere">
                  {row.name}
                </span>
              </ChevronLink>
              <span className="text-right">
                <span className="sr-only">
                  {t("events.contributions." + metric)}{" "}
                </span>
                <strong>
                  {value === null
                    ? EMPTY_VALUE
                    : metric.endsWith("Seconds")
                      ? formatDuration(value, "human")
                      : value}
                </strong>
              </span>
              {metric !== "windows" && (
                <span className="col-span-full text-xs text-muted-foreground">
                  {samples === null
                    ? t("events.statistics.windows", { count: row.windows })
                    : t("events.contributions.recorded", {
                        count: samples,
                        windows: row.windows,
                      })}
                </span>
              )}
            </li>
          ),
        )}
      </ol>
      {ordered.length > 5 && (
        <Button
          size="sm"
          variant="outline"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {t(
            expanded
              ? "events.statistics.fewer"
              : "events.statistics.allPlayers",
            { count: ordered.length },
          )}
        </Button>
      )}
    </>
  );
}
