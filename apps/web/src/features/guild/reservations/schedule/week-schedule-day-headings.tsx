import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { cn } from "cn";
import { DAYS } from "./constants";
import { WEEK_DAY_HEADING_TOP } from "./week-schedule-layout";

type WeekScheduleDayHeadingsProps = {
  weekStart: Date;
  nowDay: number;
  hoverDay: number | undefined;
};

export function WeekScheduleDayHeadings({
  weekStart,
  nowDay,
  hoverDay,
}: WeekScheduleDayHeadingsProps) {
  return DAYS.map((_, index) => {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + index);
    const isToday = index === nowDay;

    const style: React.CSSProperties & { "--weekday-index": number } = {
      top: WEEK_DAY_HEADING_TOP,
      "--weekday-index": index,
    };

    return (
      <div
        key={date.toISOString()}
        data-slot="schedule-weekday"
        className="sticky z-30 flex flex-col items-center justify-center gap-0.5 border-b border-r bg-background"
        style={style}
      >
        <span
          className={cn(
            "text-xs text-muted-foreground first-letter:uppercase",
            isToday && "font-medium text-primary",
            hoverDay === index && !isToday && "text-foreground",
          )}
        >
          {timestampToDate(date, "weekdayShort")}
        </span>
        <span
          aria-current={isToday ? "date" : undefined}
          className={cn(
            "flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
            isToday && "bg-primary text-primary-foreground",
          )}
        >
          {date.getDate()}
        </span>
      </div>
    );
  });
}
