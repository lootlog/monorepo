import { NotificationHelpDialog } from "@/components/common/notification-help-dialog";
import { CalendarClock, Hash, ListChecks, Gauge, Clock3 } from "lucide-react";
import { useTranslation } from "react-i18next";

type NotificationsInfoDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const NotificationsInfoDialog = ({
  open,
  onOpenChange,
}: NotificationsInfoDialogProps) => {
  const { t } = useTranslation();

  const sections = [
    {
      icon: Hash,
      title: t("settings.notifications.info.targets.title"),
      description: t("settings.notifications.info.targets.description"),
    },
    {
      icon: ListChecks,
      title: t("settings.notifications.info.rules.title"),
      description: t("settings.notifications.info.rules.description"),
    },
    {
      icon: CalendarClock,
      title: t("settings.notifications.info.scheduling.title"),
      description: t("settings.notifications.info.scheduling.description"),
    },
    {
      icon: Clock3,
      title: t("settings.notifications.info.jobs.title"),
      description: t("settings.notifications.info.jobs.description"),
    },
    {
      icon: Gauge,
      title: t("settings.notifications.info.limits.title"),
      description: t("settings.notifications.info.limits.description"),
    },
  ];

  return (
    <NotificationHelpDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("settings.notifications.info.title")}
      sections={sections}
    />
  );
};
