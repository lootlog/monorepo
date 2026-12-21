import { ConnectionStatusStrip } from "@/components/connection-status-strip";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("chat");

type Props = {
  status: { partialError: boolean; hasData: boolean; refreshing: boolean };
  failedGuildCount: number;
  onRetry: () => void;
};

export function ChatConnectionStatus({
  status,
  failedGuildCount,
  onRetry,
}: Props) {
  return (
    <ConnectionStatusStrip
      error={status.partialError}
      errorLabel={
        failedGuildCount > 0
          ? t("states.partialError", { count: failedGuildCount })
          : t("states.refreshError")
      }
      hasData={status.hasData}
      refreshing={status.refreshing}
      refreshingLabel={t("states.refreshing")}
      onRetry={onRetry}
    />
  );
}
