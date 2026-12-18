import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const catchChanceFormatter = new Intl.NumberFormat(PRODUCT_LOCALE, {
  style: "percent",
  maximumFractionDigits: 0,
});

export const formatCatchChance = (chance: number) =>
  catchChanceFormatter.format(chance);
