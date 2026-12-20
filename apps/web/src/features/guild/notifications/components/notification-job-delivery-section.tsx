import type { NotificationJobsResponseDto } from "@lootlog/client/main";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { useTranslation } from "react-i18next";
import { NotificationJobDetailRow } from "./notification-job-detail-row";

type NotificationJobDeliverySectionProps = {
  job: NotificationJobsResponseDto["pending"][number];
};

export const NotificationJobDeliverySection = ({
  job,
}: NotificationJobDeliverySectionProps) => {
  const { t } = useTranslation();

  const hasDeliveryDetails =
    job.attemptCount > 0 ||
    Boolean(job.providerMessageId) ||
    Boolean(job.sourceEntityType);

  if (!hasDeliveryDetails) return null;

  return (
    <section>
      <SectionCardHeader
        title={t("settings.notifications.jobDetail.sectionDelivery")}
        className="px-0"
      />
      <div className="mt-2 flex flex-col gap-3 py-3">
        {job.attemptCount > 0 ? (
          <NotificationJobDetailRow
            label={t("settings.notifications.jobDetail.attemptCount")}
            value={job.attemptCount}
          />
        ) : null}
        {job.providerMessageId ? (
          <NotificationJobDetailRow
            label={t("settings.notifications.jobDetail.providerMessageId")}
            value={
              <span className="max-w-48 truncate font-mono text-xs">
                {job.providerMessageId}
              </span>
            }
          />
        ) : null}
        {job.sourceEntityType ? (
          <NotificationJobDetailRow
            label={t("settings.notifications.jobDetail.sourceEntity")}
            value={job.sourceEntityType}
          />
        ) : null}
      </div>
    </section>
  );
};
