import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import {
  getDateFormatter,
  getLocalDate,
  MARGONEM_TIME_ZONE,
} from "@lootlog/datetime";

const COMPACT = new Intl.NumberFormat(PRODUCT_LOCALE, {
  notation: "compact",
  maximumFractionDigits: 1,
});

const DAY_MONTH = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const MONTH = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  month: "long",
  timeZone: "UTC",
});

const WEEKDAY = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  weekday: "long",
  timeZone: "UTC",
});

const TIME = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: MARGONEM_TIME_ZONE,
});

const noonOf = (localDate: string) => new Date(`${localDate}T12:00:00Z`);

const middleOfMonth = (month: number) =>
  new Date(Date.UTC(2024, month - 1, 15));

export const formatCompactCount = (value: number) => COMPACT.format(value);

export const formatDayMonth = (localDate: string) =>
  DAY_MONTH.format(noonOf(localDate));

export const formatWeekdayOfDate = (localDate: string) =>
  WEEKDAY.format(noonOf(localDate));

export const formatIsoWeekday = (isoWeekday: number) =>
  WEEKDAY.format(new Date(Date.UTC(2024, 0, isoWeekday)));

export const formatMonth = (month: number) =>
  MONTH.format(middleOfMonth(month));

export const formatMonthGenitive = (month: number) =>
  DAY_MONTH.formatToParts(middleOfMonth(month)).find(
    (part) => part.type === "month",
  )?.value ?? formatMonth(month);

const MONTH_NARROW = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  month: "narrow",
  timeZone: "UTC",
});

export const formatMonthInitial = (month: number) =>
  MONTH_NARROW.format(middleOfMonth(month)).toLocaleUpperCase(PRODUCT_LOCALE);

const formatHour = (hour: number) => `${hour}:00`;

export const formatHourSpan = (hour: number) =>
  `${formatHour(hour)}–${formatHour((hour + 1) % 24)}`;

export const formatTime = (instant: string) => TIME.format(new Date(instant));

export const localDateOfInstant = (instant: string) =>
  getDateFormatter(MARGONEM_TIME_ZONE).format(new Date(instant));

export const partialYearStartMonth = (
  trackedSince: string | null,
  year: number,
) => {
  if (trackedSince === null) return null;

  const start = getLocalDate(new Date(trackedSince), MARGONEM_TIME_ZONE);

  const coversWholeYear =
    start.year < year || (start.month === 1 && start.day === 1);

  return coversWholeYear ? null : start.month;
};
