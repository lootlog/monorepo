import { upperFirst } from "es-toolkit";
import { useTranslation } from "react-i18next";
import { CalendarClock, Clock, Swords } from "lucide-react";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { EMPTY_VALUE } from "@/constants/empty-value";
import type { summarizePlayTime } from "./summarize-play-time";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const rateFormatter = new Intl.NumberFormat(PRODUCT_LOCALE, {
  maximumFractionDigits: 1,
});

type StatisticsPlayTimeTilesProps = {
  playTime: ReturnType<typeof summarizePlayTime>;
  available: boolean;
  world?: string;
  characterSelected: boolean;
  formatDuration: (seconds: number) => string;
};

export const PLAY_TIME_COLUMNS = "lg:grid-cols-3 max-lg:*:first:col-span-2";

export function StatisticsPlayTimeTiles({
  playTime,
  available,
  world,
  characterSelected,
  formatDuration,
}: StatisticsPlayTimeTilesProps) {
  const { t } = useTranslation();

  const show = (seconds: number | null | undefined) =>
    available && seconds !== null && seconds !== undefined
      ? formatDuration(seconds)
      : EMPTY_VALUE;

  return (
    <StatsTileGrid layout="summary" className={PLAY_TIME_COLUMNS}>
      <StatsTile
        icon={Clock}
        label={t("statistics.onlineTotal")}
        value={show(playTime.totalSeconds)}
        detail={world ? upperFirst(world) : t("statistics.wholeAccount")}
      />
      <StatsTile
        icon={CalendarClock}
        label={t("statistics.onlinePerDay")}
        value={show(playTime.averageSeconds)}
        detail={
          available && playTime.totalSeconds !== null
            ? t("statistics.playedDays", { count: playTime.playedDays })
            : t("statistics.unknown")
        }
      />
      <StatsTile
        icon={Swords}
        label={t("statistics.killsPerHour")}
        value={
          available && !characterSelected && playTime.killsPerHour !== null
            ? rateFormatter.format(playTime.killsPerHour)
            : EMPTY_VALUE
        }
        detail={
          characterSelected
            ? t("statistics.killsPerHourNoCharacter")
            : t("statistics.killsPerHourDetail")
        }
      />
    </StatsTileGrid>
  );
}
