import { TOOLBAR_BUTTON } from "@/components/common/toolbar-button";
import { RefreshCooldown } from "@/components/common/refresh-cooldown";
import { Button } from "@lootlog/ui/components/button";
import { Progress } from "@lootlog/ui/components/progress";
import { Clock, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";

type RefreshDisplayJob = {
  status: string;
  processedMembers: number;
  totalMembers: number;
};

type RefreshCountdown = {
  isExpired: boolean;
  label: string;
};

type RefreshMembersStatusProps = {
  countdown: RefreshCountdown;
  displayJob: RefreshDisplayJob | null | undefined;
  isPending: boolean;
  onRefresh: () => void;
};

const getRefreshProgress = (job: RefreshDisplayJob) => {
  if (job.totalMembers <= 0) return 0;

  return (job.processedMembers / job.totalMembers) * 100;
};

export const RefreshMembersStatus = ({
  countdown,
  displayJob,
  isPending,
  onRefresh,
}: RefreshMembersStatusProps) => {
  const { t } = useTranslation();

  const isRefreshing =
    displayJob?.status === "PROCESSING" || displayJob?.status === "PENDING";

  if (isRefreshing && displayJob) {
    const progressLabel = t("settings.members.refreshingProgress", {
      processed: displayJob.processedMembers,
      total: displayJob.totalMembers,
    });

    return (
      <div className="flex min-w-48 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <RefreshCw className="size-4 animate-spin" />
          <span>{progressLabel}</span>
        </div>
        <Progress
          value={getRefreshProgress(displayJob)}
          aria-label={progressLabel}
          className="[&_[data-slot=progress-track]]:h-1.5"
        />
      </div>
    );
  }

  if (!countdown.isExpired) {
    const cooldown = { time: countdown.label };

    if (displayJob?.status === "COMPLETED") {
      return (
        <div className="flex flex-wrap items-center gap-2 text-sm text-signal-ready">
          <RefreshCw className="size-4" />
          <span>
            {t("settings.members.refreshSuccessWithCooldown", cooldown)}
          </span>
        </div>
      );
    }

    if (displayJob?.status === "FAILED") {
      return (
        <div className="flex flex-wrap items-center gap-2 text-sm text-signal-alert">
          <Clock className="size-4" />
          <span>
            {t("settings.members.refreshErrorWithCooldown", cooldown)}
          </span>
        </div>
      );
    }

    return <RefreshCooldown time={countdown.label} />;
  }

  const failed = displayJob?.status === "FAILED";

  const label = failed
    ? `${t("settings.members.refreshError")} · ${t("settings.members.retry")}`
    : t("settings.members.refreshAll");

  return (
    <Button
      {...TOOLBAR_BUTTON}
      onClick={onRefresh}
      loading={isPending}
      aria-label={label}
      icon=<RefreshCw className="size-4" />
    >
      <span className="max-md:hidden">{label}</span>
      <span className="md:hidden">
        {failed
          ? t("settings.members.retry")
          : t("settings.members.refreshAll")}
      </span>
    </Button>
  );
};
