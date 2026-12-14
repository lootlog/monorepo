import { Link } from "@tanstack/react-router";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { cn } from "cn";
import { battleModeText } from "@/components/tactics/battle-mode-text";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useSharedStoredState } from "@/hooks/use-shared-stored-state";
import { t } from "@/i18n/messages";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";

export function FightModesSummary() {
  const { set } = useEquipmentSet();
  const [opponentSet] = useSharedStoredState(STORED_OPPONENT);

  const fighters = [
    {
      side: "mine",
      name: t("fightPage.myName"),
      className: BATTLE_TEXT_COLORS.team.friendly,
      mode: battleModeText(set.tactics),
    },
    {
      side: "opponent",
      name: t("fightPage.opponentName"),
      className: BATTLE_TEXT_COLORS.team.enemy,
      mode: battleModeText(opponentSet.tactics),
    },
  ] as const;

  return (
    <ul
      aria-label={t("fightPage.fighterModes")}
      className="flex items-center divide-x divide-border"
    >
      {fighters.map(({ side, name, className, mode }) => (
        <li key={side} className="px-3 first:pl-0 last:pr-0">
          <Link
            to="/fight"
            search={{ tab: side }}
            className="flex flex-col rounded-sm text-xs leading-4 whitespace-nowrap outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className={cn("font-semibold", className)}>{name}</span>
            <span className="text-foreground">{mode}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
