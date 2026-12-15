import { Link, type LinkOptions } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { t } from "@/i18n/messages";

type WikiNotificationRowProps = {
  link: LinkOptions;
  icon: LucideIcon;
  title: string;
  detail: ReactNode;
  meta?: ReactNode;
  isUnread?: boolean;
  isAlert?: boolean;
  onNavigate: () => void;
};

export function WikiNotificationRow({
  link,
  icon: Icon,
  title,
  detail,
  meta,
  isUnread = false,
  isAlert = false,
  onNavigate,
}: WikiNotificationRowProps) {
  return (
    <li>
      <Link
        {...link}
        onClick={onNavigate}
        className={cn(
          "flex items-start gap-3 rounded-lg p-2 outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
          isUnread && "bg-primary/6",
        )}
      >
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted",
            isAlert ? "text-signal-alert" : "text-muted-foreground",
          )}
        >
          <Icon aria-hidden="true" className="size-4" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-2 text-sm font-medium text-foreground">
            <span className="min-w-0 flex-1 truncate">{title}</span>
            {meta}
          </span>
          <span className="text-xs/relaxed text-muted-foreground">
            {detail}
          </span>
        </span>
        {isUnread ? (
          <>
            <span
              aria-hidden="true"
              className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
            />
            <span className="sr-only">{t("notifications.unread")}</span>
          </>
        ) : null}
      </Link>
    </li>
  );
}
