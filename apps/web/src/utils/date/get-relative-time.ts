import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const relativeTimeFormatter = new Intl.RelativeTimeFormat(PRODUCT_LOCALE);

const UNITS = [
  ["year", 365 * 86_400],
  ["month", 30 * 86_400],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
] as const satisfies readonly (readonly [
  Intl.RelativeTimeFormatUnit,
  number,
])[];

export const getRelativeTime = (
  date: Date | string | number,
  now: Date | number = Date.now(),
) => {
  const seconds = (new Date(date).getTime() - new Date(now).getTime()) / 1_000;

  const [unit, unitSeconds] = UNITS.find(
    ([, unitSeconds]) => Math.abs(seconds) >= unitSeconds,
  ) ?? ["second", 1];

  return relativeTimeFormatter.format(Math.round(seconds / unitSeconds), unit);
};
