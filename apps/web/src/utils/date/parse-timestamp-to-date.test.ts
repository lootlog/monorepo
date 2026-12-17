import { expect, test } from "vitest";
import { timestampToDate } from "./parse-timestamp-to-date";

const date = new Date(2026, 1, 3, 7, 5, 9);

test.each([
  ["dateTime", "03.02.2026 07:05"],
  ["dateTimeWithSeconds", "03.02.2026 07:05:09"],
  ["dayMonthTime", "03.02 07:05"],
  ["weekdayDayMonthShortTime", "wt., 3 lut, 07:05"],
  ["weekdayDayMonthYearLongTime", "wtorek, 3 lutego 2026, 07:05"],
] as const)("formats %s in Polish", (format, expected) => {
  expect(timestampToDate(date, format)).toBe(expected);
});
