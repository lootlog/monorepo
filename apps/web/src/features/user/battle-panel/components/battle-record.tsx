import { formatBattleMetric } from "@lootlog/battle-ui/lib/value-utils";
import { useTranslation } from "react-i18next";

export function BattleRecord({
  wins,
  losses,
}: {
  wins: number;
  losses: number;
}) {
  const { t } = useTranslation();

  return (
    <span className="whitespace-nowrap tabular-nums">
      <span className="sr-only">
        {t("battlePanel.statistics.records.wins", { count: wins })},{" "}
        {t("battlePanel.statistics.records.losses", { count: losses })}
      </span>
      <span aria-hidden>
        <span className="text-signal-ready">{formatBattleMetric(wins)}</span>
        <span className="px-1 text-muted-foreground">–</span>
        <span className="text-destructive">{formatBattleMetric(losses)}</span>
      </span>
    </span>
  );
}
