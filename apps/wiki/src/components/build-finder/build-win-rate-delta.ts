import { t } from "@/i18n/messages";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

export const formatWinRateDelta = (delta: number) =>
  t("buildFinder.results.winRateDelta", {
    delta: (delta * 100).toLocaleString(PRODUCT_LOCALE, {
      maximumFractionDigits: 1,
      signDisplay: "exceptZero",
    }),
  });
