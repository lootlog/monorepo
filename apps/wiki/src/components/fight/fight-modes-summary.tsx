import { Link } from "@tanstack/react-router";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { cn } from "cn";
import { battleModeText } from "@/components/tactics/battle-mode-text";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import { useFightOpponent } from "@/contexts/fight-opponent-context";

export function FightModesSummary() {
  const { set } = useEquipmentSet();
  const opponent = useFightOpponent();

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
      mode: battleModeText(opponent.set.tactics),
    },
  ] as const;

  return (
    <ul
      aria-label={t("fightPage.fighterModes")}
      className="flex min-w-0 items-center divide-x divide-border"
    >
      {fighters.map(({ side, name, className, mode }) => (
        <li key={side} className="min-w-0 px-3 first:pl-0 last:pr-0">
          <Link
            to="/simulator/$side"
            params={{ side }}
            className="flex min-w-0 flex-col rounded-sm text-xs leading-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className={cn("truncate font-semibold", className)}>
              {name}
            </span>
            <span className="truncate text-foreground">{mode}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
