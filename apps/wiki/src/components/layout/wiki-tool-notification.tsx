import { Hammer, Swords, TriangleAlert } from "lucide-react";
import { buildSearchMatchup } from "@/components/build-finder/build-search-matchup";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { formatNumber } from "@lootlog/domain/locale";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { formatClockTime } from "@/lib/clock-time";
import type { ToolNotification } from "@/lib/tool-notifications";
import { t } from "@/i18n/messages";
import { WikiNotificationRow } from "./wiki-notification-row";

type WikiToolNotificationProps = {
  notification: ToolNotification;
  searches: readonly BuildSearchEntry[];
  onNavigate: () => void;
};

const buildFinderDetail = (entry: BuildSearchEntry | undefined) => {
  if (!entry) return "";

  const matchup = buildSearchMatchup(entry);
  const label = `${matchup.searched} ${t("buildFinder.tile.versus")} ${matchup.rival}`;

  if (entry.status !== "done") return label;

  const { current, proposed, improves } = entry.run.proposal;

  if (entry.run.generated)
    return [
      label,
      t("buildFinder.impact.generated", {
        share: formatShare(proposed.winRate),
      }),
    ].join(" · ");

  return improves
    ? t("notifications.buildFinderBetter", {
        matchup: label,
        current: formatShare(current.winRate),
        proposed: formatShare(proposed.winRate),
      })
    : t("notifications.buildFinderNoBetter", { matchup: label });
};

export function WikiToolNotification({
  notification,
  searches,
  onNavigate,
}: WikiToolNotificationProps) {
  const isFailed = notification.status === "failed";

  const meta = (
    <time
      dateTime={new Date(notification.createdAt).toISOString()}
      className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums"
    >
      {formatClockTime(notification.createdAt)}
    </time>
  );

  const common = {
    meta,
    isUnread: !notification.isRead,
    isAlert: isFailed,
    onNavigate,
  };

  if (notification.kind === "fight") {
    return (
      <WikiNotificationRow
        {...common}
        link={{ to: "/simulator" }}
        icon={isFailed ? TriangleAlert : Swords}
        title={t(
          isFailed ? "notifications.fightFailed" : "notifications.fightDone",
        )}
        detail={
          notification.status === "done"
            ? t("notifications.fightDoneDetail", {
                share: formatShare(notification.winRate),
                runs: formatNumber(notification.runs),
              })
            : t("notifications.retry")
        }
      />
    );
  }

  return (
    <WikiNotificationRow
      {...common}
      link={{
        to: "/simulator/build-finder/results/$runId",
        params: { runId: notification.runId },
      }}
      icon={isFailed ? TriangleAlert : Hammer}
      title={t(
        isFailed
          ? "notifications.buildFinderFailed"
          : "notifications.buildFinderDone",
      )}
      detail={buildFinderDetail(
        searches.find((entry) => entry.id === notification.runId),
      )}
    />
  );
}
