import { DisclosureSection } from "@/components/common/disclosure-section";
import { useTranslation } from "react-i18next";
import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import type { KillHistoryMemberEntry } from "@lootlog/client/main";
import { groupBy } from "es-toolkit";
import { useIsViewer } from "@/hooks/auth/use-is-viewer";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { formatDuration } from "@/utils/date/format-duration";
import { canReadMemberActivity } from "../../utils/event-access";
import { formatPoints } from "../../utils/format-points";

const date = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  dateStyle: "medium",
  timeZone: MARGONEM_TIME_ZONE,
});

function dailyActivity(kills: KillHistoryMemberEntry[]) {
  const grouped = groupBy(kills, (kill) =>
    date.format(new Date(kill.killedAt)),
  );

  return Object.entries(grouped).map(([day, entries]) => {
    const complete = entries.every(
      (kill) => kill.memberPoint.trackingDurationSeconds !== null,
    );

    return {
      day,
      count: entries.length,
      effort: entries.filter((kill) => kill.outcome === "EFFORT").length,
      points: entries.reduce(
        (sum, { memberPoint }) =>
          memberPoint.countsInRanking === false
            ? sum
            : sum + memberPoint.points,
        0,
      ),
      seconds: complete
        ? entries.reduce(
            (sum, kill) =>
              sum + (kill.memberPoint.trackingDurationSeconds ?? 0),
            0,
          )
        : null,
    };
  });
}

type Props = {
  kills: KillHistoryMemberEntry[];
  partial: boolean;
  unavailable: boolean;
  discordId?: string;
};

export function MemberDailySummary({
  kills,
  partial,
  unavailable,
  discordId,
}: Props) {
  const { t } = useTranslation();
  const viewer = useIsViewer();
  const { data: policy } = useGuildPermissions();

  if (
    unavailable ||
    !kills.length ||
    !canReadMemberActivity(policy, viewer(discordId))
  )
    return null;

  return (
    <DisclosureSection title={t("events.statistics.daily")}>
      {partial && (
        <p
          className="border-b border-sidebar-border px-3 py-3 text-sm text-muted-foreground sm:px-4"
          role="status"
        >
          {t("events.statistics.partial", { count: kills.length })}
        </p>
      )}
      {dailyActivity(kills).map((row) => (
        <div
          key={row.day}
          className="grid gap-2 border-b border-sidebar-border p-3 text-sm tabular-nums sm:px-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <strong>{row.day}</strong>
          <span>
            {t("events.statistics.dailyCount", {
              count: row.count,
              effort: row.effort,
            })}
          </span>
          <span>
            {row.seconds === null
              ? t("events.statistics.timeMissing")
              : formatDuration(row.seconds, "human")}
          </span>
          <span>
            {t("events.statistics.points", {
              points: formatPoints(row.points),
            })}
          </span>
        </div>
      ))}
    </DisclosureSection>
  );
}
