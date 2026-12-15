import { Bell, Hammer, Swords } from "lucide-react";
import { useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { LiveDot } from "@/components/common/live-dot";
import { useBuildSearches } from "@/hooks/use-build-searches";
import { useRunningTools } from "@/hooks/use-running-tools";
import { t } from "@/i18n/messages";
import { runningSearch } from "@/lib/build-finder/build-search-store";
import {
  clearToolNotifications,
  markToolNotificationsRead,
  useToolNotifications,
} from "@/lib/tool-notifications";
import { WikiNotificationRow } from "./wiki-notification-row";
import { WikiToolNotification } from "./wiki-tool-notification";

export function WikiNotifications() {
  const [isOpen, setIsOpen] = useState(false);
  const notifications = useToolNotifications((state) => state.notifications);
  const searches = useBuildSearches();
  const running = useRunningTools();
  const unread = notifications.filter(({ isRead }) => !isRead).length;
  const runningId = runningSearch(searches)?.id;

  const changeOpen = (open: boolean) => {
    if (!open) markToolNotificationsRead();

    setIsOpen(open);
  };

  const close = () => changeOpen(false);

  const runningRows = [
    running.fight === null ? null : (
      <WikiNotificationRow
        key="fight"
        link={{ to: "/simulator" }}
        icon={Swords}
        title={t("notifications.fight")}
        detail={t("notifications.running", { share: running.fight })}
        meta={<LiveDot className="size-3.5" />}
        onNavigate={close}
      />
    ),
    running.buildFinder === null || runningId === undefined ? null : (
      <WikiNotificationRow
        key="buildFinder"
        link={{
          to: "/simulator/build-finder/results/$runId",
          params: { runId: runningId },
        }}
        icon={Hammer}
        title={t("notifications.buildFinder")}
        detail={t("notifications.running", { share: running.buildFinder })}
        meta={<LiveDot className="size-3.5" />}
        onNavigate={close}
      />
    ),
  ].filter((row) => row !== null);

  const isEmpty = runningRows.length === 0 && notifications.length === 0;

  return (
    <Popover open={isOpen} onOpenChange={changeOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative shrink-0"
            aria-label={
              unread > 0
                ? t("notifications.openUnread", { count: unread })
                : t("notifications.open")
            }
          />
        }
      >
        <Bell aria-hidden="true" />
        {unread > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 size-2 rounded-full bg-primary ring-2 ring-sidebar"
          />
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 flex-col p-0">
        <div className="flex h-11 items-center justify-between gap-2 border-b px-3">
          <p className="text-sm font-medium">{t("notifications.title")}</p>
          {notifications.length > 0 ? (
            <Button variant="ghost" size="xs" onClick={clearToolNotifications}>
              {t("notifications.clear")}
            </Button>
          ) : null}
        </div>
        {isEmpty ? (
          <p className="px-4 py-6 text-center text-sm text-pretty text-muted-foreground">
            {t("notifications.empty")}
          </p>
        ) : (
          <ul className="flex max-h-96 flex-col gap-0.5 overflow-y-auto p-1">
            {runningRows}
            {notifications.map((notification) => (
              <WikiToolNotification
                key={notification.id}
                notification={notification}
                searches={searches}
                onNavigate={close}
              />
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
