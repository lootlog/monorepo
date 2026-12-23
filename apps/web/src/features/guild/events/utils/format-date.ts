import {
  DATE_FORMAT,
  timestampToDate,
} from "@/utils/date/parse-timestamp-to-date";

export const formatTime = (date: Date): string =>
  timestampToDate(date, "timeWithSeconds");

export const formatTimeShort = (date: Date): string =>
  timestampToDate(date, "time");

export const formatDateTimeShort = (date: Date): string =>
  timestampToDate(date, "dayMonthTime");

const formatDate = (date: Date): string => timestampToDate(date, DATE_FORMAT);

export const formatDateRange = (
  start: Date,
  end: Date | null,
  openEndLabel: string,
): string => `${formatDate(start)} – ${end ? formatDate(end) : openEndLabel}`;
