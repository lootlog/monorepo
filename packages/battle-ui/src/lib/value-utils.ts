import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const battleMetricFormatter = new Intl.NumberFormat(PRODUCT_LOCALE, {
  maximumFractionDigits: 1,
});

export const formatBattleMetric = (value: number): string =>
  battleMetricFormatter.format(value);

const signedBattleMetricFormatter = new Intl.NumberFormat(PRODUCT_LOCALE, {
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

export const formatSignedBattleMetric = (value: number): string =>
  signedBattleMetricFormatter.format(value);
