import { cn } from "cn";
import { useFighterNames } from "@/lib/fight/fight-names";
import { FIGHT_SIDES } from "./fight-sides";

export function FightSidesLegend() {
  const { mine, opponent } = useFighterNames();

  return (
    <span className="flex items-center gap-3 text-xs text-muted-foreground">
      {FIGHT_SIDES.map((side, index) => (
        <span key={side.fill} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={cn("size-2 rounded-xs", side.fill)}
          />
          {index === 0 ? mine : opponent}
        </span>
      ))}
    </span>
  );
}
