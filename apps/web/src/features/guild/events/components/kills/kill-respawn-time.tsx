import type { KillHistoryEntry } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { formatDuration } from "@/utils/date/format-duration";

type KillRespawnTimeProps = {
  kill: Pick<
    KillHistoryEntry,
    "outcome" | "isManualClose" | "killedAt" | "minSpawnTimeAtKill"
  >;
};

export const KillRespawnTime = ({ kill }: KillRespawnTimeProps) => {
  const { t } = useTranslation();

  if (kill.isManualClose) {
    return (
      <span className="block text-right text-xs font-medium text-signal-timer">
        {t(
          kill.outcome === "EFFORT"
            ? "events.review.effort"
            : "events.kills.manualCloseLabel",
        )}
      </span>
    );
  }

  const respawnTimeSeconds = Math.trunc(
    (Date.parse(kill.killedAt) - Date.parse(kill.minSpawnTimeAtKill)) / 1000,
  );

  return (
    <span className="block text-right font-medium tabular-nums">
      {formatDuration(respawnTimeSeconds, "human")}
    </span>
  );
};
