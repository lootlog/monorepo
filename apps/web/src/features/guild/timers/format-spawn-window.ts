import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { isSameDay } from "@/utils/date/calendar-days";

export const formatSpawnWindow = (from: string, to: string, now: number) => {
  const start = timestampToDate(
    from,
    isSameDay(from, now) ? "time" : "dayMonthTime",
  );

  const end = timestampToDate(
    to,
    isSameDay(from, to) ? "time" : "dayMonthTime",
  );

  return `${start}–${end}`;
};
