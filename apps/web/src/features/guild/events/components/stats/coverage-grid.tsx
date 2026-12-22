import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { EventActivityReport } from "@lootlog/client/main";
import { cn } from "cn";
import { EMPTY_VALUE } from "@/constants/empty-value";
import { formatDuration } from "@/utils/date/format-duration";
import { EventSelect } from "../shared/event-select";

const periods = ["0", "6", "12", "18"] as const;

const days = [0, 1, 2, 3, 4, 5, 6];

export function CoverageGrid({
  hours,
}: {
  hours: EventActivityReport["hours"];
}) {
  const { t } = useTranslation();
  const [start, setStart] = useState<(typeof periods)[number]>("0");
  const [selected, select] = useState<number>();

  if (!hours.length) return <p>{t("events.contributions.emptyHours")}</p>;

  const cells = new Map(
    hours.map((cell) => [cell.weekday * 24 + cell.hour, cell]),
  );

  const range = Array.from({ length: 6 }, (_, index) => Number(start) + index);
  const detail = selected === undefined ? undefined : cells.get(selected);

  const describe = (cell: (typeof hours)[number]) =>
    t("events.contributions.detail", {
      day: t("events.statistics.day" + cell.weekday),
      hour: cell.hour,
      active: formatDuration(cell.activeSeconds, "human"),
      available: formatDuration(cell.availableSeconds, "human"),
    });

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <EventSelect
          label={t("events.contributions.range")}
          value={start}
          values={periods}
          onChange={(value) => {
            setStart(value);
            select(undefined);
          }}
          describe={(value) => value + "–" + (Number(value) + 5)}
        />
        <p className="min-w-48 flex-1 text-muted-foreground">
          {t("events.contributions.hourlyNote")}
        </p>
      </div>
      <table className="w-full max-w-2xl table-fixed border-separate text-center text-xs tabular-nums">
        <caption className="sr-only">{t("events.contributions.hours")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("events.statistics.day")}</th>
            {range.map((hour) => (
              <th key={hour} scope="col">
                {hour}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day}>
              <th scope="row">{t("events.statistics.day" + day)}</th>
              {range.map((hour) => {
                const id = day * 24 + hour;
                const cell = cells.get(id);

                if (!cell || !cell.availableSeconds)
                  return <td key={id}>{EMPTY_VALUE}</td>;

                const percentage = Math.round(
                  (cell.activeSeconds / cell.availableSeconds) * 100,
                );

                return (
                  <td key={id}>
                    <button
                      type="button"
                      className={cn(
                        "focus-ring w-full rounded-md py-2 font-semibold",
                        percentage >= 90
                          ? "bg-signal-ready/30"
                          : percentage >= 50
                            ? "bg-signal-timer/15"
                            : "bg-signal-alert/20",
                        id === selected && "ring-1 ring-foreground",
                      )}
                      aria-pressed={selected === id}
                      aria-label={describe(cell)}
                      onClick={() => select(selected === id ? undefined : id)}
                    >
                      {percentage}%
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p role="status">{detail ? describe(detail) : null}</p>
    </>
  );
}
