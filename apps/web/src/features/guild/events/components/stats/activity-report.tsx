import {
  useGetEventActivityReport,
  type GetEventActivityReportParams,
  type GetEventActivityReportPathParameters,
} from "@lootlog/client/main";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BandSection } from "@lootlog/ui/components/band-section";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { EventSelect } from "../shared/event-select";
import {
  memberMeasures,
  type MemberMeasure,
  reportViews,
  type ReportView,
} from "../../utils/activity-projection";
import { ActivityMembers } from "./activity-members";
import { ActivityLocations } from "./activity-locations";
import { CoverageGrid } from "./coverage-grid";

type Props = {
  params: GetEventActivityReportPathParameters;
  query: GetEventActivityReportParams;
};

export function ActivityReport({ params, query }: Props) {
  const { t } = useTranslation();
  const [chosenView, setView] = useState<ReportView>();
  const [metric, setMetric] = useState<MemberMeasure>("windows");
  const result = useGetEventActivityReport(params, query);
  const report = result.data;

  if (result.isLoading)
    return (
      <p className="p-3 text-sm" role="status">
        {t("common.loading")}
      </p>
    );

  if (result.error || !report)
    return (
      <QueryErrorNotice
        message={t("events.error")}
        onRetry={() => void result.refetch()}
      />
    );

  const view = chosenView ?? (report.hours.length ? "hours" : "members");

  return (
    <BandSection
      id="statistics-activity-report"
      title={t("events.contributions.title")}
      tiled
    >
      <div className="grid min-w-0 gap-3 p-3 text-sm sm:px-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(2,minmax(0,14rem))_minmax(0,1fr)] sm:items-end">
          <EventSelect
            label={t("events.contributions.view")}
            value={view}
            values={reportViews}
            onChange={(next) => {
              setView(next);
              setMetric("windows");
            }}
            describe={(item) => t(`events.contributions.${item}`)}
          />
          {view === "members" && report.members.length > 0 && (
            <EventSelect
              label={t("events.period.metric")}
              values={memberMeasures}
              value={metric}
              onChange={setMetric}
              describe={(measure) => t("events.contributions." + measure)}
            />
          )}
          <p className="col-span-full text-xs leading-5 text-muted-foreground tabular-nums xl:col-span-1 xl:col-start-3 xl:pb-2">
            {t("events.contributions.incomplete", {
              maps: report.summaries,
              hours: report.hourlySamples,
              total: report.settlements,
            })}
          </p>
        </div>
        {view === "members" && (
          <ActivityMembers metric={metric} report={report} params={params} />
        )}
        {view === "hours" && <CoverageGrid hours={report.hours} />}
        {(view === "maps" || view === "targets") && (
          <ActivityLocations report={report} view={view} params={params} />
        )}
      </div>
    </BandSection>
  );
}
