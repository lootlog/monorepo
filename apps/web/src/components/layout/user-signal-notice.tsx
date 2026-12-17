import { cn } from "cn";
import { useTranslation } from "react-i18next";
import type { LiveSignal } from "@/components/layout/user-signal-avatar";

type DegradedSignal = Exclude<LiveSignal, "live">;

const SIGNAL_DOT_COLOR: Record<DegradedSignal, string> = {
  connecting: "bg-muted-foreground animate-pulse motion-reduce:animate-none",
  offline: "bg-signal-timer",
};

type UserSignalNoticeProps = {
  signal: LiveSignal;
  className?: string;
};

export const UserSignalNotice = ({
  signal,
  className,
}: UserSignalNoticeProps) => {
  const { t } = useTranslation();

  if (signal === "live") return null;

  return (
    <div
      className={cn(
        "flex gap-2.5 rounded-lg bg-muted/40 px-3 py-2.5",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-1 size-1.5 shrink-0 rounded-full",
          SIGNAL_DOT_COLOR[signal],
        )}
      />
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-semibold leading-none">
          {t(`layout.userMenu.${signal}`)}
        </span>
        <span className="text-xs leading-snug text-muted-foreground">
          {t(`layout.userMenu.${signal}Description`)}
        </span>
      </div>
    </div>
  );
};
