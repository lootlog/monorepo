import { formatLevel } from "@lootlog/domain/profession";
import { BattleDamageTags } from "@/components/battle/battle-damage-tags";
import { CharacterAvatar } from "@/components/filters/character-avatar";
import type { BattleDamageTagWarrior } from "@/components/battle/utils/battle-damage-tag-data";

type BattleWarriorLineData = BattleDamageTagWarrior & {
  icon: string;
  lvl: number;
  name: string;
  prof: string;
};

type BattleWarriorLineProps = {
  opposingWarrior?: BattleDamageTagWarrior;
  warrior: BattleWarriorLineData;
};

export function BattleWarriorLine({
  opposingWarrior,
  warrior,
}: BattleWarriorLineProps) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <CharacterAvatar icon={warrior.icon} />
      <span className="truncate text-sm font-semibold" title={warrior.name}>
        {warrior.name}
      </span>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {formatLevel(warrior.lvl, warrior.prof)}
      </span>
      {opposingWarrior && (
        <BattleDamageTags
          warrior={warrior}
          opposingTeam={[opposingWarrior]}
          className="relative z-1"
          badgeProps={{ tabIndex: -1 }}
        />
      )}
    </div>
  );
}
