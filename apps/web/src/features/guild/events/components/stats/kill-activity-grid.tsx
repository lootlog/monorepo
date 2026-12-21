import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { useEventKillHistory } from "../../hooks/queries/use-event-kill-history";
import { Button } from "@lootlog/ui/components/button";
import { formatDuration } from "@/utils/date/format-duration";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import {
  hourBands,
  killActivity,
  observedIntervals,
} from "../../utils/kill-activity";
import { cn } from "cn";
import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";

type Params = { guildId: string; eventId: string };

export function KillActivityGrid({
  params,
  heroId,
  bounds,
}: {
  params: Params;
  heroId?: string;
  bounds?: { from: string; to: string };
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<number>();
  const query = useEventKillHistory({ ...params, heroId, limit: 100 });

  if (query.isLoading)
    return (
      <p role="status" className="p-3 text-sm">
        {t("common.loading")}
      </p>
    );

  if (query.error || !query.data)
    return (
      <QueryErrorNotice
        message={t("events.error")}
        onRetry={() => void query.refetch()}
      />
    );
  const items = query.data.pages.flatMap((page) => page.items);
  const oldest = items[items.length - 1];

  const partial =
    query.hasNextPage &&
    (!bounds ||
      !oldest ||
      Date.parse(oldest.killedAt) >= Date.parse(bounds.from));

  const report = killActivity(items, bounds);
  const intervals = observedIntervals(report.confirmed);

  const details =
    report.cells.flat().find((cell) => cell.key === selected)?.items ?? [];

  return (
    <div className="grid min-w-0 gap-3 p-3 text-sm sm:px-4">
      <p>
        {t("events.statistics.sample", {
          count: report.count,
          effort: report.effort,
          sample: report.sample,
        })}
      </p>
      {partial && (
        <div className="flex flex-wrap gap-2 items-center">
          <p className="text-muted-foreground" role="status">
            {t("events.statistics.sampleLimit", { count: items.length })}
          </p>
          <Button
            size="sm"
            variant="outline"
            loading={query.isFetchingNextPage}
            disabled={query.isFetching}
            onClick={() => void query.fetchNextPage()}
          >
            {t("events.statistics.loadOlder")}
          </Button>
        </div>
      )}
      {report.unknown > 0 && (
        <p>{t("events.statistics.unknown", { count: report.unknown })}</p>
      )}
      {intervals ? (
        <div>
          <p>
            {t("events.statistics.intervals", {
              count: intervals.count,
              min: formatDuration(intervals.min, "human"),
              max: formatDuration(intervals.max, "human"),
              median: formatDuration(intervals.median, "human"),
            })}
          </p>
          <p className="text-muted-foreground">
            {t("events.statistics.pairs")}
          </p>
        </div>
      ) : (
        <p className="text-muted-foreground">
          {t("events.statistics.noPairs")}
        </p>
      )}
      {report.count > 0 && (
        <table className="w-full max-w-2xl table-fixed border-separate text-center text-xs tabular-nums">
          <caption className="pb-2 text-start text-sm">
            {t("events.statistics.hourly")}
          </caption>
          <thead>
            <tr>
              <th scope="col">{t("events.statistics.day")}</th>
              {hourBands.map((hour) => (
                <th key={hour} scope="col">
                  {hour}–{hour + 3}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.cells.map((row, day) => (
              <tr key={day}>
                <th scope="row">{t("events.statistics.day" + day)}</th>
                {row.map((cell) => (
                  <td key={cell.key}>
                    {cell.items.length ? (
                      <button
                        type="button"
                        className={cn(
                          "focus-ring w-full rounded-md py-2 font-semibold",
                          cell.items.length === report.peak
                            ? "bg-signal-ready/30"
                            : "bg-signal-ready/10",
                          selected === cell.key && "ring-1 ring-foreground",
                        )}
                        aria-pressed={selected === cell.key}
                        aria-label={t("events.statistics.showKills", {
                          day: t("events.statistics.day" + day),
                          hour: cell.hour,
                          end: cell.hour + 3,
                          count: cell.items.length,
                        })}
                        onClick={() =>
                          setSelected(
                            selected === cell.key ? undefined : cell.key,
                          )
                        }
                      >
                        {cell.items.length}
                      </button>
                    ) : (
                      0
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {details.map((item) => (
        <ChevronLink
          key={item.id}
          render={
            <Link
              to="/$guildId/events/$eventId/heroes/$heroId/kills/$killId"
              params={{ ...params, heroId: item.heroNpcId, killId: item.id }}
            />
          }
        >
          <span className="truncate">{item.heroNpc.npcName}</span> ·{" "}
          {new Date(item.killedAt).toLocaleString(PRODUCT_LOCALE, {
            timeZone: MARGONEM_TIME_ZONE,
          })}
        </ChevronLink>
      ))}
    </div>
  );
}
