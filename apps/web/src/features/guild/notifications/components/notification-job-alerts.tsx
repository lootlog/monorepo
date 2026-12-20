import type { NotificationJobsResponseDto } from "@lootlog/client/main";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@lootlog/ui/components/alert";
import { useTranslation } from "react-i18next";
import { getJobErrorMessage } from "../utils/notification-settings.utils";

type NotificationJobAlertsProps = {
  job: NotificationJobsResponseDto["pending"][number];
};

export const NotificationJobAlerts = ({ job }: NotificationJobAlertsProps) => {
  const { t } = useTranslation();

  return (
    <>
      {job.blockedReason ? (
        <Alert variant="timer">
          <AlertTitle>
            {t("settings.notifications.jobDetail.blockedReason")}
          </AlertTitle>
          <AlertDescription>
            {getJobErrorMessage(job.blockedReason, t)}
          </AlertDescription>
        </Alert>
      ) : null}
      {job.lastError ? (
        <Alert variant="alert">
          <AlertTitle>
            {t("settings.notifications.jobDetail.lastError")}
          </AlertTitle>
          <AlertDescription>
            {getJobErrorMessage(job.lastError, t)}
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  );
};
