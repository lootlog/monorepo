import { DENSE_TEXT_CLASS } from "@lootlog/ui/lib/typography";
import { formatLevel } from "@lootlog/domain/profession";
import { PlayerTile } from "@/components/battle/player-tile";
import { BattleListWarriorName } from "@/components/battle/battle-list-warrior-name";
import type { BattleDamageTagWarrior } from "@/components/battle/utils/battle-damage-tag-data";
import { cn } from "cn";

type BattlePanelPvpWarriorSummaryData = BattleDamageTagWarrior & {
  icon: string;
  id?: string;
  lvl: number;
  name: string;
  prof: string;
};

type BattlePanelPvpWarriorSummaryProps = {
  className?: string;
  opposingWarrior?: BattleDamageTagWarrior;
  warrior: BattlePanelPvpWarriorSummaryData;
};

export function BattlePanelPvpWarriorSummary({
  className,
  opposingWarrior,
  warrior,
}: BattlePanelPvpWarriorSummaryProps) {
  return (
    <div className={cn("flex min-w-0 items-center gap-1.5", className)}>
      <div className="relative h-9 w-6 shrink-0 overflow-visible">
        <PlayerTile
          player={warrior}
          className="absolute left-0 top-0 origin-top-left scale-75"
        />
      </div>
      <div className="min-w-0 leading-tight">
        <BattleListWarriorName
          name={warrior.name}
          warrior={warrior}
          opponent={opposingWarrior}
          className={cn("truncate font-semibold", DENSE_TEXT_CLASS)}
        />
        <span className="text-xs tabular-nums text-muted-foreground">
          ({formatLevel(warrior.lvl, warrior.prof)})
        </span>
      </div>
    </div>
  );
}
