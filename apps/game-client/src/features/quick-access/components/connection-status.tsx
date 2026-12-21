import { cn } from "cn";
import { useState, type FC } from "react";
import { IconButton } from "@/components/ui/icon-button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CONNECTION_STATUS_TONE,
  CONNECTION_TONE_TEXT_CLASS_NAME,
  SIGNED_OUT_CONNECTION_TONE,
} from "@/components/connection-status-tone";
import { useSocket } from "@/contexts/socket-context";
import { useSignInRequired } from "@/hooks/auth/use-login-state";
import { useWindowsStore } from "@/store/windows.store";
import { ConnectionStatusIcon } from "@/features/quick-access/components/connection-status-icon";
import { ConnectionStatusDetails } from "@/features/quick-access/components/connection-status-details";
import { useHeartbeatLatency } from "@/features/quick-access/hooks/use-heartbeat-latency";
import { useSubmissionFeedback } from "@/features/quick-access/hooks/use-submission-feedback";
import type { RealtimeConnectionStatus } from "@/lib/realtime-connection-status";
import { LoaderCircle, LogIn, Wifi, WifiOff } from "lucide-react";
import { useTranslation } from "@/i18n/translation";

const STATUS_ICON = {
  online: {
    Icon: Wifi,
    className: CONNECTION_TONE_TEXT_CLASS_NAME[CONNECTION_STATUS_TONE.online],
  },
  connecting: {
    Icon: LoaderCircle,
    className: cn(
      CONNECTION_TONE_TEXT_CLASS_NAME[CONNECTION_STATUS_TONE.connecting],
      "ll:animate-spin ll:motion-reduce:animate-none",
    ),
  },
  reconnecting: {
    Icon: WifiOff,
    className:
      CONNECTION_TONE_TEXT_CLASS_NAME[CONNECTION_STATUS_TONE.reconnecting],
  },
  unreachable: {
    Icon: WifiOff,
    className:
      CONNECTION_TONE_TEXT_CLASS_NAME[CONNECTION_STATUS_TONE.unreachable],
  },
} as const satisfies Record<
  RealtimeConnectionStatus,
  { Icon: typeof Wifi; className: string }
>;

const SIGNED_OUT_ICON = {
  Icon: LogIn,
  className: CONNECTION_TONE_TEXT_CLASS_NAME[SIGNED_OUT_CONNECTION_TONE],
};

const isOutage = (status: RealtimeConnectionStatus) =>
  status === "reconnecting" || status === "unreachable";

export const ConnectionStatus: FC = () => {
  const { t } = useTranslation("quickAccess");
  const { t: tCommon } = useTranslation("common");
  const { status } = useSocket();
  const [open, setOpen] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const { visible: feedback, signalCount } = useSubmissionFeedback();

  const [recovery, setRecovery] = useState({ status, count: 0 });

  if (recovery.status !== status) {
    setRecovery({
      status,
      count:
        recovery.count +
        (status === "online" && isOutage(recovery.status) ? 1 : 0),
    });
  }

  const heartbeatLatencyMs = useHeartbeatLatency(open || tooltipOpen);
  const openAndFocus = useWindowsStore((state) => state.openAndFocus);

  const signedOut = useSignInRequired();
  const online = !signedOut && status === "online";

  const statusLabel = signedOut
    ? tCommon("connection.signedOut")
    : tCommon(`connection.${status}`);

  const { Icon, className: iconClassName } = signedOut
    ? SIGNED_OUT_ICON
    : STATUS_ICON[status];

  const pingLabel =
    online && heartbeatLatencyMs !== null
      ? t("connection.heartbeatPing", { ping: heartbeatLatencyMs })
      : null;

  const canReconnect = !signedOut && isOutage(status);

  return (
    <>
      <span role="status" className="ll:sr-only">
        {feedback
          ? t(`connection.submission.${feedback.kind}.${feedback.outcome}`)
          : null}
      </span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <IconButton
            label={[statusLabel, pingLabel].filter(Boolean).join(" ")}
            onTooltipOpenChange={setTooltipOpen}
            tooltip={
              <div className="ll:flex ll:flex-col">
                <span>{statusLabel}</span>
                {pingLabel ? (
                  <span className="ll:text-muted-foreground ll:tabular-nums">
                    {pingLabel}
                  </span>
                ) : null}
              </div>
            }
          >
            <ConnectionStatusIcon
              Icon={Icon}
              className={iconClassName}
              recoveryCount={signedOut ? 0 : recovery.count}
              signalCount={signalCount}
              feedback={feedback}
            />
          </IconButton>
        </PopoverTrigger>
        <PopoverContent
          className="ll:flex ll:w-56 ll:flex-col ll:gap-2 ll:text-xs"
          align="end"
          side="bottom"
        >
          <ConnectionStatusDetails
            Icon={Icon}
            iconClassName={iconClassName}
            statusLabel={statusLabel}
            pingLabel={pingLabel}
            online={online}
            signedOut={signedOut}
            canReconnect={canReconnect}
            onSignIn={() => {
              setOpen(false);
              openAndFocus("extension-login");
            }}
          />
        </PopoverContent>
      </Popover>
    </>
  );
};
