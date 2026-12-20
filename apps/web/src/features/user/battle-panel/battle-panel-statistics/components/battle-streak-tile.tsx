import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import type { Streak } from "@/lib/api/battlelog-types";
import { Flame, Snowflake } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

type BattleStreakTileProps = {
  streak: Streak | undefined;
  loadingValue: ReactNode;
  loadingDetail: ReactNode;
};

export function BattleStreakTile({
  streak,
  loadingValue,
  loadingDetail,
}: BattleStreakTileProps) {
  const { t } = useTranslation();
  const label = t("battlePanel.statistics.currentStreak.title");

  if (!streak) {
    return (
      <StatsTile
        icon={Flame}
        label={label}
        value={loadingValue}
        detail={loadingDetail}
      />
    );
  }

  const isLossStreak = streak.current.type === "losses";

  const countKey = isLossStreak
    ? "battlePanel.statistics.records.losses"
    : "battlePanel.statistics.records.wins";

  return (
    <StatsTile
      icon={isLossStreak ? Snowflake : Flame}
      label={label}
      value={
        streak.current.type === "none" ? (
          "–"
        ) : (
          <span
            className={
              isLossStreak
                ? BATTLE_TEXT_COLORS.metric.lossStreak
                : BATTLE_TEXT_COLORS.metric.winStreak
            }
          >
            {t(countKey, { count: streak.current.count })}
          </span>
        )
      }
      detail={t("battlePanel.statistics.records.record", {
        value: t(countKey, {
          count: isLossStreak ? streak.longest.losses : streak.longest.wins,
        }),
      })}
    />
  );
}
