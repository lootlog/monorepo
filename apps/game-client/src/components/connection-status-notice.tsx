import { cn } from "cn";
import { LogIn } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";
import { AsyncStatusIndicator } from "@/components/async-status-indicator";
import { useWindowsStore } from "@/store/windows.store";

export type ConnectionNotice = {
  kind: "error" | "loading" | "warning";
  label: string;
  action: "retry" | "signIn" | null;
};

type ConnectionStatusNoticeProps = {
  notice: ConnectionNotice;
  leaving: boolean;
  onRetry?: () => void;
};

export const ConnectionStatusNotice: FC<ConnectionStatusNoticeProps> = ({
  notice,
  leaving,
  onRetry,
}) => {
  const { t } = useTranslation("common");
  const openAndFocus = useWindowsStore((state) => state.openAndFocus);
  const signsIn = notice.action === "signIn";

  const retry = {
    signIn: () => openAndFocus("extension-login"),
    retry: onRetry,
  };

  return (
    <div
      className={cn(
        "ll:-mt-px ll:h-7 ll:shrink-0 ll:overflow-hidden ll:mobile:h-10",
        leaving ? "ll-status-strip-exit" : "ll-status-strip-enter",
      )}
    >
      <AsyncStatusIndicator
        active
        className="ll:mt-0"
        kind={notice.kind}
        label={notice.label}
        layout="strip"
        onRetry={notice.action ? retry[notice.action] : undefined}
        retryLabel={signsIn ? t("auth.signIn") : t("actions.retry")}
        retryIcon={signsIn ? <LogIn aria-hidden /> : undefined}
      />
    </div>
  );
};
