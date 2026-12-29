import { OneVsOneStatsTable } from "@/components/battle/one-vs-one-stats-table";
import { BattleStatsTable } from "@/components/battle/battle-stats-table";
import { BattleStatsCustomizationActions } from "@/components/battle/battle-stats-customization-actions";
import type { useStatsCustomization } from "@/hooks/use-stats-customization";
import type { Battle } from "@/lib/api/battlelog-types";
import { useTranslation } from "react-i18next";

type BattleDetailStatsPanelProps = {
  battle: Battle;
  hideZeros: boolean;
  setHideZeros: (value: boolean) => void;
  statsCustomization: ReturnType<typeof useStatsCustomization>;
};

export function BattleDetailStatsPanel({
  battle,
  hideZeros,
  setHideZeros,
  statsCustomization,
}: BattleDetailStatsPanelProps) {
  const { t } = useTranslation();
  const headerTitle = t("battlePanel.single.statistics.title");

  if (battle.type !== "1v1") {
    return <BattleStatsTable battle={battle} headerTitle={headerTitle} />;
  }

  return (
    <OneVsOneStatsTable
      battle={battle}
      headerTitle={headerTitle}
      headerActions={
        <BattleStatsCustomizationActions
          customization={statsCustomization}
          hideZeros={hideZeros}
          setHideZeros={setHideZeros}
        />
      }
      hideZeros={hideZeros}
      statsCustomizationConfig={statsCustomization.config}
    />
  );
}
