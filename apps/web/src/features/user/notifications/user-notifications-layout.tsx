import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function UserNotificationsLayout({
  children,
  loading,
}: {
  children: ReactNode;
  loading?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <ScrollArea
      data-under-top-bar
      aria-busy={loading}
      className="h-full min-h-0"
    >
      <h1 className="sr-only">{t("settings.userNotifications.title")}</h1>
      {children}
    </ScrollArea>
  );
}
