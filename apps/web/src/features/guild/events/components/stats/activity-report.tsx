import {
  useGetEventActivityReport,
  type GetEventActivityReportParams,
  type GetEventActivityReportPathParameters,
} from "@lootlog/client/main";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BandSection } from "@lootlog/ui/components/band-section";
import { Button } from "@lootlog/ui/components/button";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { EventSelect } from "../shared/event-select";
import {
  exportActivity,
  reportViews,
  type ReportView,
} from "../../utils/activity-projection";
import { ActivityMembers } from "./activity-members";
import { ActivityLocations } from "./activity-locations";
import { CoverageGrid } from "./coverage-grid";

type Props = {
  params: GetEventActivityReportPathParameters;
  query: GetEventActivityReportParams;
  target?: string;
};

export function ActivityReport({ params, query, target }: Props) {
  const { t } = useTranslation();
  const [chosenView, setView] = useState<ReportView>();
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
      trailing={
        <Button
          variant="chip"
          size="sm"
          disabled={!report[view].length}
          onClick={() => exportActivity(report, view, t, { ...query, target })}
        >
          {t("events.contributions.periodCsv")}
        </Button>
      }
    >
      <div className="grid min-w-0 gap-3 p-3 text-sm sm:px-4">
        <div className="flex items-center gap-3 flex-wrap">
          <EventSelect
            label={t("events.contributions.view")}
            value={view}
            values={reportViews}
            onChange={setView}
            describe={(item) => t(`events.contributions.${item}`)}
          />
          <p className="min-w-48 flex-1 text-muted-foreground tabular-nums">
            {t("events.contributions.incomplete", {
              maps: report.summaries,
              hours: report.hourlySamples,
              total: report.settlements,
            })}
          </p>
        </div>
        {view === "members" && (
          <ActivityMembers report={report} params={params} />
        )}
        {view === "hours" && <CoverageGrid hours={report.hours} />}
        {(view === "maps" || view === "targets") && (
          <ActivityLocations report={report} view={view} params={params} />
        )}
      </div>
    </BandSection>
  );
}
