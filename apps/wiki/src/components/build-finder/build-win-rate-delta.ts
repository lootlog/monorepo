import { t } from "@/i18n/messages";

export const formatWinRateDelta = (delta: number) =>
  t("buildFinder.results.winRateDelta", {
    delta: (delta * 100).toLocaleString("pl-PL", {
      maximumFractionDigits: 1,
      signDisplay: "exceptZero",
    }),
  });
