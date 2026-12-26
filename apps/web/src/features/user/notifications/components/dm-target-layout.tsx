import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { MessageCircleMore } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

type DmTargetLayoutProps = {
  status: ReactNode;
  children: ReactNode;
  actions: ReactNode;
  needsSetup?: boolean;
};

export function DmTargetLayout({
  status,
  children,
  actions,
  needsSetup,
}: DmTargetLayoutProps) {
  const { t } = useTranslation();

  return (
    <div data-list-tile className={cn("@container", LIST_TILE_RULE_CLASS)}>
      <div
        className={cn(
          "flex flex-col gap-3 py-3 @2xl:flex-row @2xl:items-center",
          LIST_TILE_INSET_CLASS,
          needsSetup && "bg-signal-timer/[0.06]",
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <MessageCircleMore aria-hidden className="size-4 text-primary" />
          </span>
          <div className="flex min-h-10 min-w-0 flex-1 flex-col justify-center gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-semibold">
                {t("settings.userNotifications.dm.title")}
              </span>
              {status}
            </div>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-muted-foreground">
              {children}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-12 @2xl:pl-0">
          {actions}
        </div>
      </div>
    </div>
  );
}
