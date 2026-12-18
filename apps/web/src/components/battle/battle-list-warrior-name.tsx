import { BattleDamageTags } from "./battle-damage-tags";
import type { BattleDamageTagWarrior } from "./utils/battle-damage-tag-data";

type BattleListWarriorNameProps = {
  name: string;
  warrior?: BattleDamageTagWarrior;
  opponent?: BattleDamageTagWarrior;
  className: string;
};

export function BattleListWarriorName({
  name,
  warrior,
  opponent,
  className,
}: BattleListWarriorNameProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-1">
      <span className={className} title={name}>
        {name}
      </span>
      {warrior && opponent && (
        <BattleDamageTags
          warrior={warrior}
          opposingTeam={[opponent]}
          className="relative z-1 max-w-full flex-wrap"
          badgeProps={{ tabIndex: -1 }}
        />
      )}
    </div>
  );
}
