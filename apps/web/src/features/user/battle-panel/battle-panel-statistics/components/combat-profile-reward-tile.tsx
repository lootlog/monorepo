import {
  formatBattleMetric,
  formatSignedBattleMetric,
} from "@lootlog/battle-ui/lib/value-utils";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import type { CombatProfileResponseDto } from "@lootlog/client/battlelog";
import { Award, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

type CombatProfileRewardTileProps = {
  summary: CombatProfileResponseDto["summary"] | undefined;
  rated: boolean;
  loadingValue: ReactNode;
  loadingDetail: ReactNode;
};

export function CombatProfileRewardTile({
  summary,
  rated,
  loadingValue,
  loadingDetail,
}: CombatProfileRewardTileProps) {
  const { t } = useTranslation();
  const icon = rated ? TrendingUp : Award;

  const label = rated
    ? t("battlePanel.statistics.combatProfile.cards.rating")
    : t("battlePanel.statistics.combatProfile.cards.honorPoints");

  if (!summary) {
    return (
      <StatsTile
        icon={icon}
        label={label}
        value={loadingValue}
        detail={loadingDetail}
      />
    );
  }

  const perBattle = (total: number) =>
    summary.totalBattles > 0 ? total / summary.totalBattles : 0;

  if (!rated) {
    return (
      <StatsTile
        icon={icon}
        label={label}
        value={formatBattleMetric(summary.totalPH)}
        detail={t("battlePanel.statistics.combatProfile.details.perBattle", {
          value: formatBattleMetric(perBattle(summary.totalPH)),
        })}
      />
    );
  }

  return (
    <StatsTile
      icon={icon}
      label={label}
      value={
        <span
          className={
            summary.totalRatingDelta >= 0
              ? BATTLE_TEXT_COLORS.result.won
              : BATTLE_TEXT_COLORS.result.lost
          }
        >
          {formatSignedBattleMetric(summary.totalRatingDelta)}
        </span>
      }
      detail={t(
        "battlePanel.statistics.combatProfile.details.ratingPerBattle",
        {
          value: formatSignedBattleMetric(perBattle(summary.totalRatingDelta)),
        },
      )}
    />
  );
}
