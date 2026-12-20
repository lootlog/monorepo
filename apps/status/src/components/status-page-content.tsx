import { RefreshCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { infrastructureStatusQuery } from "@lootlog/domain/infrastructure-status";
import { StatusIncidentsList } from "./status-incidents-list";
import { StatusLoadError } from "./status-load-error";
import { StatusMetrics } from "./status-metrics";
import { StatusOverallCard } from "./status-overall-card";
import { StatusServicesSection } from "./status-services-section";
import { StatusUptimeBar } from "./status-uptime-bar";

export function StatusPageContent() {
  const { t } = useTranslation();

  const { data, isPending, isFetching, isError, refetch } = useQuery(
    infrastructureStatusQuery(),
  );

  const retry = () => void refetch();

  const renderBody = () => {
    if (isPending) {
      return (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      );
    }

    if (isError || !data) {
      return <StatusLoadError isFetching={isFetching} onRetry={retry} />;
    }

    const operationalCount = data.services.filter(
      (service) => service.status === "operational",
    ).length;

    return (
      <>
        <StatusOverallCard data={data} />
        <StatusMetrics data={data} operationalCount={operationalCount} />
        <StatusServicesSection
          data={data}
          operationalCount={operationalCount}
        />
        <StatusUptimeBar history={data.history} />
        <StatusIncidentsList incidents={data.incidents} />
      </>
    );
  };

  return (
    <div className="status-container flex flex-col gap-6 py-8 md:gap-8 md:py-12">
      <PortalPageHeader
        title={t("status.heading")}
        description={t("status.subtitle")}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={isFetching}
            icon={<RefreshCw />}
            onClick={retry}
          >
            {isFetching ? t("status.refreshing") : t("status.refresh")}
          </Button>
        }
      />

      {renderBody()}
    </div>
  );
}
