import {
  BATTLE_RESULT_STATUS_CONFIG,
  type BattleResultStatusValue,
} from "@/components/battle/battle-result-status";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

export const BATTLE_TEAM_RESULT_STYLES: Record<
  BattleResultStatusValue,
  { text: string; wash: string }
> = {
  won: {
    text: "text-green-400",
    wash: "bg-linear-to-b from-green-500/12 via-green-500/4 to-transparent",
  },
  lost: {
    text: "text-red-400",
    wash: "bg-linear-to-b from-red-500/10 via-red-500/3 to-transparent",
  },
  flee: {
    text: "text-signal-timer",
    wash: "bg-linear-to-b from-signal-timer/10 via-signal-timer/3 to-transparent",
  },
  draw: {
    text: "text-signal-live",
    wash: "bg-linear-to-b from-signal-live/10 via-signal-live/3 to-transparent",
  },
  unfinished: {
    text: "text-muted-foreground",
    wash: "",
  },
};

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
