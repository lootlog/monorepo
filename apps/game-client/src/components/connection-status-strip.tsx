import { type FC, useState } from "react";
import { useTranslation } from "@/i18n/translation";
import { AsyncStatusBar } from "@/components/async-status-bar";
import {
  type ConnectionNotice,
  ConnectionStatusNotice,
} from "@/components/connection-status-notice";
import { CONNECTION_STATUS_TONE } from "@/components/connection-status-tone";
import { useSocket } from "@/contexts/socket-context";
import { useDelayedVisibility } from "@/hooks/ui/use-delayed-visibility";
import { useNoticePresence } from "@/hooks/ui/use-notice-presence";
import { useSignInRequired } from "@/hooks/auth/use-login-state";
import type { RealtimeConnectionStatus } from "@/lib/realtime-connection-status";

type ConnectionStatusStripProps = {
  className?: string;
  error: boolean;
  errorLabel: string;
  hasData: boolean;
  refreshing: boolean;
  refreshingLabel: string;
  onRetry?: () => void;
};

const CONNECTION_NOTICE_DELAY_MS = {
  connecting: 1500,
  online: 0,
  reconnecting: 1000,
  unreachable: 1000,
} as const;

const CONNECTION_NOTICE_KIND = {
  neutral: "loading",
  warning: "warning",
} as const;

const REFRESHING_NOTICE_DELAY_MS = 200;

const resolveNotice = ({
  connection,
  connectionDue,
  connectionLabel,
  error,
  errorLabel,
  refreshingDue,
  refreshingLabel,
  signedOut,
  signedOutLabel,
}: {
  connection: RealtimeConnectionStatus;
  connectionDue: boolean;
  connectionLabel: string;
  error: boolean;
  errorLabel: string;
  refreshingDue: boolean;
  refreshingLabel: string;
  signedOut: boolean;
  signedOutLabel: string;
}): ConnectionNotice | null => {
  if (signedOut)
    return { kind: "warning", label: signedOutLabel, action: "signIn" };

  if (error) return { kind: "error", label: errorLabel, action: "retry" };

  if (connectionDue && connection !== "online") {
    return {
      kind: CONNECTION_NOTICE_KIND[CONNECTION_STATUS_TONE[connection]],
      label: connectionLabel,
      action: null,
    };
  }

  if (refreshingDue) {
    return { kind: "loading", label: refreshingLabel, action: null };
  }

  return null;
};

export const ConnectionStatusStrip: FC<ConnectionStatusStripProps> = ({
  className,
  error,
  errorLabel,
  hasData,
  refreshing,
  refreshingLabel,
  onRetry,
}) => {
  const { t } = useTranslation("common");
  const { status } = useSocket();
  const signedOut = useSignInRequired();

  const connectionDue = useDelayedVisibility(
    hasData && status !== "online",
    CONNECTION_NOTICE_DELAY_MS[status],
  );

  const refreshingDue = useDelayedVisibility(
    refreshing,
    REFRESHING_NOTICE_DELAY_MS,
  );

  const notice = resolveNotice({
    connection: status,
    connectionDue,
    connectionLabel: t(`connection.${status}`),
    error,
    errorLabel,
    refreshingDue,
    refreshingLabel,
    signedOut: hasData && signedOut,
    signedOutLabel: t("connection.signedOut"),
  });

  const [lastNotice, setLastNotice] = useState(notice);

  if (
    notice &&
    (notice.kind !== lastNotice?.kind || notice.label !== lastNotice.label)
  ) {
    setLastNotice(notice);
  }

  const { mounted, leaving } = useNoticePresence(notice !== null);

  const shownNotice = notice ?? lastNotice;

  return (
    <AsyncStatusBar className={className}>
      {mounted && shownNotice ? (
        <ConnectionStatusNotice
          notice={shownNotice}
          leaving={leaving}
          onRetry={onRetry}
        />
      ) : null}
    </AsyncStatusBar>
  );
};
