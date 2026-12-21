import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { useTranslation } from "react-i18next";
import { useListEventRanking } from "@lootlog/client/main";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { formatDuration } from "@/utils/date/format-duration";
import { periodResults } from "../../utils/period-results";
import { formatSignedPoints } from "../../utils/format-points";
import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";

export function PeriodComparison({
  params,
  bounds,
  target,
  current,
}: {
  params: { guildId: string; eventId: string };
  bounds: { from: string; to: string };
  target?: string;
  current: ReturnType<typeof periodResults>;
}) {
  const { t } = useTranslation();
  const ranking = useListEventRanking(params, bounds);

  if (ranking.isLoading)
    return (
      <p role="status" className="p-3 text-sm">
        {t("common.loading")}
      </p>
    );

  if (!ranking.data || ranking.error)
    return (
      <QueryErrorNotice
        message={t("events.ranking.error")}
        onRetry={() => void ranking.refetch()}
      />
    );
  const previous = periodResults(ranking.data, target);
  const delta = current.seconds - previous.seconds;

  return (
    <p
      className="border-b p-3 text-sm tabular-nums sm:px-4 text-muted-foreground"
      role="status"
    >
      {t("events.statistics.comparison", {
        from: new Date(bounds.from).toLocaleDateString(PRODUCT_LOCALE, {
          timeZone: MARGONEM_TIME_ZONE,
        }),
        to: new Date(Date.parse(bounds.to) - 1).toLocaleDateString(
          PRODUCT_LOCALE,
          {
            timeZone: MARGONEM_TIME_ZONE,
          },
        ),
        points: formatSignedPoints(current.points - previous.points),
        people: formatSignedPoints(current.rows.length - previous.rows.length),
        time:
          (delta > 0 ? "+" : delta < 0 ? "−" : "") +
          formatDuration(Math.abs(delta), "human"),
      })}
    </p>
  );
}
