import { NotificationHelpDialog } from "@/components/common/notification-help-dialog";
import { Eye, Gauge, ShieldAlert, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";

type UserNotificationsInfoDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  watchedItemsLimit: number;
};

const sections = [
  {
    key: "howItWorks",
    icon: Zap,
  },
  {
    key: "limits",
    icon: Gauge,
  },
  {
    key: "scope",
    icon: ShieldAlert,
  },
  {
    key: "quickAdd",
    icon: Eye,
  },
] as const;

export const UserNotificationsInfoDialog = ({
  open,
  onOpenChange,
  watchedItemsLimit,
}: UserNotificationsInfoDialogProps) => {
  const { t } = useTranslation();

  return (
    <NotificationHelpDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("settings.userNotifications.infoDialog.title")}
      sections={sections.map(({ key, icon }) => ({
        icon,
        title: t(`settings.userNotifications.infoDialog.${key}.title`),
        description: t(
          `settings.userNotifications.infoDialog.${key}.description`,
          { limit: watchedItemsLimit },
        ),
      }))}
    />
  );
};
