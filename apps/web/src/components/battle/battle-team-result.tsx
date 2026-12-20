import {
  BATTLE_RESULT_STATUS_CONFIG,
  type BattleResultStatusValue,
} from "@/components/battle/battle-result-status-config";
import { BATTLE_TEAM_RESULT_STYLES } from "./battle-team-result-styles";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

export function BattleTeamResult({
  result,
}: {
  result: BattleResultStatusValue;
}) {
  const { t } = useTranslation();
  const { icon: Icon, labelKey } = BATTLE_RESULT_STATUS_CONFIG[result];

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 text-sm font-bold uppercase leading-none tracking-[0.14em]",
        BATTLE_TEAM_RESULT_STYLES[result].text,
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {t(labelKey)}
    </span>
  );
}
