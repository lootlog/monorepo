import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const DATE_PART_OPTIONS = {
  date: { day: "2-digit", month: "2-digit", year: "numeric" },
  dayMonth: { day: "2-digit", month: "2-digit" },
  time: { hour: "2-digit", minute: "2-digit" },
  timeWithSeconds: { hour: "2-digit", minute: "2-digit", second: "2-digit" },
  weekdayShort: { weekday: "short" },
  dayMonthShort: { day: "numeric", month: "short" },
  dayMonthLong: { day: "numeric", month: "long" },
  dayMonthYearLong: { day: "numeric", month: "long", year: "numeric" },
  weekdayDayMonthShort: { weekday: "short", day: "numeric", month: "short" },
  weekdayDayMonthLong: { weekday: "long", day: "numeric", month: "long" },
  weekdayDayMonthYearLong: {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

type DatePart = keyof typeof DATE_PART_OPTIONS;

const JOINED_PARTS = {
  dateTime: { parts: ["date", "time"], separator: " " },
  dateTimeWithSeconds: { parts: ["date", "timeWithSeconds"], separator: " " },
  dayMonthTime: { parts: ["dayMonth", "time"], separator: " " },
  weekdayDayMonthShortTime: {
    parts: ["weekdayDayMonthShort", "time"],
    separator: ", ",
  },
  weekdayDayMonthYearLongTime: {
    parts: ["weekdayDayMonthYearLong", "time"],
    separator: ", ",
  },
} satisfies Record<
  string,
  { readonly parts: readonly DatePart[]; readonly separator: string }
>;

export type TimestampFormat = DatePart | keyof typeof JOINED_PARTS;

export const DATE_FORMAT = "date" satisfies TimestampFormat;

export const DATE_TIME_WITH_SECONDS_FORMAT =
  "dateTimeWithSeconds" satisfies TimestampFormat;

const formatters = new Map<DatePart, Intl.DateTimeFormat>();

const formatPart = (date: Date, part: DatePart) => {
  let formatter = formatters.get(part);

  if (!formatter) {
    formatter = new Intl.DateTimeFormat(
      PRODUCT_LOCALE,
      DATE_PART_OPTIONS[part],
    );
    formatters.set(part, formatter);
  }

  return formatter.format(date);
};

const isJoinedFormat = (
  format: TimestampFormat,
): format is keyof typeof JOINED_PARTS => format in JOINED_PARTS;

export const timestampToDate = (
  timestamp: Date | string | number,
  format: TimestampFormat = "dateTime",
) => {
  const date = new Date(timestamp);

  if (!isJoinedFormat(format)) return formatPart(date, format);

  const { parts, separator } = JOINED_PARTS[format];

  return parts.map((part) => formatPart(date, part)).join(separator);
};
