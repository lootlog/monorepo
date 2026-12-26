import { useFilteredListSurface } from "@/components/common/use-filtered-list-surface";
import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ResultsSurface } from "@/components/common/results-surface";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { SettingsListError } from "@/components/common/settings-list-error";
import type { NotificationJobsResponseDto } from "@lootlog/client/main";
import { History, SearchX } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NotificationHistoryRow } from "./notification-history-row";
import { NotificationJobDetailDialog } from "./notification-job-detail-dialog";
import { NotificationTileSkeleton } from "../notification-tile-skeleton";
import {
  getJobStatusLabel,
  getJobKindLabel,
  getNotificationTriggerTranslationKey,
} from "../utils/notification-settings.utils";

type Job = NotificationJobsResponseDto["history"][number];

type NotificationHistoryListProps = {
  historyJobs: Job[];
  isLoading: boolean;
  isError: boolean;
  isRetrying: boolean;
  onRetry: () => void;
};

export const NotificationHistoryList = ({
  historyJobs,
  isLoading,
  isError,
  isRetrying,
  onRetry,
}: NotificationHistoryListProps) => {
  const { t } = useTranslation();

  const [selectedJob, setSelectedJob] = useState<Job | null>(null);

  const {
    visible: visibleJobs,
    clear: clearFilters,
    surface,
  } = useFilteredListSurface({
    items: historyJobs,
    searchLabel: t("settings.notifications.historyFilterPlaceholder"),
    searchText: (job) =>
      [
        job.rule.name,
        job.target.displayName,
        job.target.externalId,
        t(getNotificationTriggerTranslationKey(job.rule.triggerType)),
        getJobKindLabel(job.jobKind, t),
      ].join(" "),
    group: (job) => job.status,
    describe: (status) => getJobStatusLabel(status, t),
    filterLabel: t("settings.notifications.historyStatusesLabel"),
  });

  const renderContent = () => {
    if (isError) {
      return (
        <SettingsListError
          title={t("settings.notifications.empty.loadError")}
          isRetrying={isRetrying}
          onRetry={onRetry}
        />
      );
    }

    if (isLoading) {
      return <CardListSkeleton rows={8} card={<NotificationTileSkeleton />} />;
    }

    if (historyJobs.length === 0) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            scene="history"
            icon={History}
            title={t("settings.notifications.empty.historyJobs")}
          />
        </div>
      );
    }

    if (visibleJobs.length === 0) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            scene="search"
            icon={SearchX}
            title={t("settings.notifications.empty.filteredHistory")}
            description={t(
              "settings.notifications.empty.filteredHistoryDescription",
            )}
            action={<ClearFiltersButton onClear={clearFilters} />}
          />
        </div>
      );
    }

    return visibleJobs.map((job) => (
      <NotificationHistoryRow
        key={job.id}
        job={job}
        openJobDetails={setSelectedJob}
      />
    ));
  };

  return (
    <>
      <ResultsSurface
        {...surface}
        filtersLabel={t("settings.notifications.historyFilterLabel")}
      >
        {renderContent()}
      </ResultsSurface>
      <NotificationJobDetailDialog
        job={selectedJob}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedJob(null);
          }
        }}
      />
    </>
  );
};
