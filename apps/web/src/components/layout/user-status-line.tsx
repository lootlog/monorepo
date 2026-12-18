import type { ReactNode } from "react";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import type { LiveSignal } from "@/components/layout/user-signal-avatar";

const SIGNAL_LABEL_CLASS: Record<LiveSignal, string> = {
  live: "text-sidebar-foreground/60 not-only:sr-only",
  connecting: "text-sidebar-foreground/60",
  offline: "text-signal-timer",
};

type UserStatusLineProps = {
  signal: LiveSignal;
  title: ReactNode;
};

export const UserStatusLine = ({ signal, title }: UserStatusLineProps) => {
  const { t } = useTranslation();

  return (
    <span className="flex h-3 min-w-0 flex-col">
      {signal === "live" && title}
      <span
        role="status"
        className={cn(
          "truncate text-xs leading-none transition-colors",
          SIGNAL_LABEL_CLASS[signal],
        )}
      >
        {t(`layout.userMenu.${signal}`)}
      </span>
    </span>
  );
};
