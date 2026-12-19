import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

export const formatClockTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString(PRODUCT_LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
  });
