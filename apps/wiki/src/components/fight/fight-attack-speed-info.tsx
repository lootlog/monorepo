import { Info } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { t } from "@/i18n/messages";
import type { FighterSnapshot } from "@/lib/fight/fight-snapshot";
import { FightAttackSpeedBreakdown } from "./fight-attack-speed-breakdown";

export function FightAttackSpeedInfo({
  index,
  fighters,
  nameOf,
}: {
  index: number;
  fighters: readonly FighterSnapshot[];
  nameOf: (index: number) => string;
}) {
  const fighter = fighters[index];

  if (!fighter) return null;

  const name = nameOf(index);

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t("fightPage.turn.speed.open", { name })}
            className="-my-1 shrink-0"
          >
            <Info aria-hidden="true" className="size-3.5" />
          </Button>
        }
      />
      <PopoverContent align="start" className="flex w-80 flex-col gap-2 p-3">
        <p className="text-xs font-semibold">
          {t("fightPage.turn.speed.title", { name })}
        </p>
        <FightAttackSpeedBreakdown
          fighter={fighter}
          fighters={fighters}
          nameOf={nameOf}
        />
      </PopoverContent>
    </Popover>
  );
}
