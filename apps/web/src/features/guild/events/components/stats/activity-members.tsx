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
import { EventSelect } from "../shared/event-select";
import {
  memberMeasures,
  measurement,
  type MemberMeasure,
} from "../../utils/activity-projection";

export function ActivityMembers({
  report,
  params,
}: {
  report: EventActivityReport;
  params: GetEventActivityReportPathParameters;
}) {
  const { t } = useTranslation();
  const [metric, setMetric] = useState<MemberMeasure>("windows");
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
      <div className="flex flex-wrap items-center gap-3">
        <EventSelect
          label={t("events.period.metric")}
          values={memberMeasures}
          value={metric}
          onChange={setMetric}
          describe={(measure) => t("events.contributions." + measure)}
        />
        <p className="min-w-48 max-w-2xl flex-1 text-muted-foreground">
          {t("events.contributions.memberHelp")}
        </p>
      </div>
      {legacy && (
        <p role="status" className="text-muted-foreground">
          {t("events.contributions.unknownReliefs", {
            count: report.unknownReliefs,
          })}
        </p>
      )}
      <ol className="divide-y">
        {(expanded ? ordered : ordered.slice(0, 5)).map(
          ({ row, samples, value }) => (
            <li
              key={row.memberId}
              className="grid items-center gap-2 py-2 tabular-nums sm:grid-cols-3"
            >
              <ChevronLink
                render={
                  <Link
                    to="/$guildId/events/$eventId/members/$memberId"
                    params={{ ...params, memberId: String(row.memberId) }}
                  />
                }
              >
                <span className="truncate">{row.name}</span>
              </ChevronLink>
              <span>
                {t("events.contributions." + metric)} ·{" "}
                <strong>
                  {value === null
                    ? EMPTY_VALUE
                    : metric.endsWith("Seconds")
                      ? formatDuration(value, "human")
                      : value}
                </strong>
              </span>
              <span className="text-muted-foreground">
                {samples === null
                  ? t("events.statistics.windows", { count: row.windows })
                  : t("events.contributions.recorded", {
                      count: samples,
                      windows: row.windows,
                    })}
              </span>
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
