import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

export const longDay = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  dateStyle: "long",
  timeZone: "UTC",
});

const monthOfYear = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const MONTH = /^\d{4}-(?:0[1-9]|1[0-2])$/;

export const formatCatalogDay = (day: string) =>
  longDay.format(new Date(`${day}T00:00:00Z`));

export const isCatalogMonth = (value: unknown): value is string =>
  MONTH.test(String(value ?? ""));

export const formatCatalogMonth = (month: string) =>
  monthOfYear.format(new Date(`${month}-01T00:00:00Z`));

export const latestCatalogMonths = (count: number, now = new Date()) =>
  Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index))
      .toISOString()
      .slice(0, 7),
  );

const RECENT_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export const isRecentCatalogDay = (day: string, now = new Date()) =>
  now.getTime() - new Date(`${day}T00:00:00Z`).getTime() <=
  RECENT_DAYS * DAY_MS;
