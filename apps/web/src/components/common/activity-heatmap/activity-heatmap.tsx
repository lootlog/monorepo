import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { clamp, upperFirst } from "es-toolkit";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import {
  activityLevel,
  activityLevelClasses,
  calendarOffset,
  type ActivityDay,
} from "./activity-calendar";
import { formatIsoWeekday } from "@/components/common/kill-analytics/format-statistics-date";
import { ActivityLegend } from "./activity-legend";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const fullDateFormatter = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  dateStyle: "full",
  timeZone: MARGONEM_TIME_ZONE,
});

const monthFormatter = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  month: "short",
  timeZone: MARGONEM_TIME_ZONE,
});

type ActivityHeatmapProps = {
  days: ActivityDay[];
  label: string;
  fill?: boolean;
  showDetails?: boolean;
  unknownDisplay?: "distinct" | "lowest";
  formatValue: (value: number) => string;
};

export function ActivityHeatmap({
  days,
  label,
  formatValue,
  fill = false,
  showDetails = true,
  unknownDisplay = "distinct",
}: ActivityHeatmapProps) {
  const { t } = useTranslation();
  const scroller = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const [focused, setFocused] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>();
  const selected = days.find((day) => day.date === selectedDate);
  const activeIndex = Math.min(focused ?? days.length - 1, days.length - 1);
  const lastDate = days[days.length - 1]?.date;
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- ResizeObserver that keeps the heatmap scrolled to the latest day
  useEffect(() => {
    const element = scroller.current;

    if (!element) return;

    const pinToLatest = () => {
      element.scrollLeft = element.scrollWidth;
    };

    pinToLatest();
    const observer = new ResizeObserver(pinToLatest);
    observer.observe(element);

    return () => observer.disconnect();
  }, [lastDate, days.length]);
  const maximum = Math.max(1, ...days.map(({ value }) => value ?? 0));
  const offset = days[0] ? calendarOffset(days[0].date) : 0;

  const describe = (day: ActivityDay) => {
    const date = fullDateFormatter.format(new Date(`${day.date}T12:00:00Z`));

    const value =
      day.value === null ? t("statistics.unknown") : formatValue(day.value);

    const details = [
      `${date}: ${value}${day.partial ? ` · ${t("statistics.partialDay")}` : ""}`,
    ];

    if (day.worlds?.length) {
      details.push(
        t("statistics.sourceWorlds", {
          worlds: day.worlds.map(upperFirst).join(", "),
        }),
      );
    }

    if (day.worldsComplete === false) {
      details.push(t("statistics.sourceWorldsIncomplete"));
    }

    return details.join("\n");
  };

  return (
    <div
      className={cn(
        "min-w-0",
        fill ? "flex min-h-0 flex-1 flex-col gap-2" : "space-y-2",
      )}
    >
      <ScrollArea
        ref={scroller}
        orientation="horizontal"
        className={cn("min-w-0 pb-2", fill && "shrink-0")}
        role="group"
        aria-label={label}
      >
        <div
          className={cn("grid gap-1", "w-max")}
          style={{
            gridTemplateColumns: `2rem repeat(${Math.ceil((days.length + offset) / 7)}, ${fill ? "var(--activity-cell, 20px)" : "20px"})`,
            gridTemplateRows: `20px repeat(7, ${fill ? "var(--activity-cell, 20px)" : "20px"})`,
          }}
        >
          <span
            aria-hidden
            className="sticky left-0 z-10 bg-card"
            style={{ gridColumn: 1, gridRow: 1 }}
          />
          {Array.from({ length: 7 }, (_, weekday) => (
            <span
              key={`weekday-${weekday}`}
              aria-hidden
              className="sticky left-0 z-10 flex items-center justify-end bg-card pr-1 text-2xs text-muted-foreground"
              style={{ gridColumn: 1, gridRow: weekday + 2 }}
            >
              {formatIsoWeekday(weekday + 1, true)}
            </span>
          ))}
          {days.map((day, index) => (
            <div key={day.date} className="contents">
              {(day.date.endsWith("-01") ||
                (index === 0 && Number(day.date.slice(8)) <= 24)) && (
                <span
                  aria-hidden
                  className="text-2xs text-muted-foreground"
                  style={{
                    gridColumn: Math.floor((index + offset) / 7) + 2,
                    gridRow: 1,
                  }}
                >
                  {monthFormatter.format(new Date(`${day.date}T12:00:00Z`))}
                </span>
              )}
              <Tooltip>
                <TooltipTrigger
                  render=<button type="button" />
                  ref={(element) => {
                    if (element) buttons.current.set(index, element);
                    else buttons.current.delete(index);
                  }}
                  aria-label={describe(day)}
                  aria-current={
                    showDetails && day.date === selectedDate
                      ? "true"
                      : undefined
                  }
                  data-activity-cell=""
                  tabIndex={activeIndex === index ? 0 : -1}
                  className={cn(
                    "block size-full rounded-[3px] focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                    !showDetails && "cursor-default",
                    activityLevelClasses[
                      activityLevel(
                        unknownDisplay === "lowest"
                          ? (day.value ?? 0)
                          : day.value,
                        maximum,
                      )
                    ],
                  )}
                  style={{
                    gridColumn: Math.floor((index + offset) / 7) + 2,
                    gridRow: ((index + offset) % 7) + 2,
                  }}
                  onFocus={() => setFocused(index)}
                  onClick={
                    showDetails ? () => setSelectedDate(day.date) : undefined
                  }
                  onKeyDown={(event) => {
                    const moves = new Map([
                      ["ArrowRight", 7],
                      ["ArrowLeft", -7],
                      ["ArrowDown", 1],
                      ["ArrowUp", -1],
                    ]);

                    let next = index + (moves.get(event.key) ?? 0);

                    if (event.key === "Home") next = 0;

                    if (event.key === "End") next = days.length - 1;

                    if (next === index) return;
                    event.preventDefault();
                    buttons.current
                      .get(clamp(next, 0, days.length - 1))
                      ?.focus();
                  }}
                />
                <TooltipContent className="max-w-72 whitespace-pre-line">
                  {describe(day)}
                </TooltipContent>
              </Tooltip>
            </div>
          ))}
        </div>
      </ScrollArea>
      {showDetails && (
        <p
          className={cn(
            "text-xs text-muted-foreground",
            fill ? "h-8 shrink-0" : "min-h-4",
          )}
          aria-live="polite"
        >
          {selected ? describe(selected) : t("statistics.heatmapHint")}
        </p>
      )}
      <ActivityLegend showUnknown={unknownDisplay === "distinct"} />
    </div>
  );
}
