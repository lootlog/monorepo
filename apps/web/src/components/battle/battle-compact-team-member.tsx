import { formatLevel } from "@lootlog/domain/profession";
import { PlayerTile } from "@/components/battle/player-tile";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { BattleDamageTags } from "@/components/battle/battle-damage-tags";
import type { BattleWarrior as Warrior } from "@/lib/api/battlelog-types";
import { BattleWarriorStatusIcon } from "@/components/battle/battle-warrior-status-icon";
import { cn } from "cn";
import type { FC } from "react";

export type BattleCompactTeamMemberProps = {
  cdnBaseUrl: string;
  compact?: boolean;
  isCurrentCharacter: boolean;
  member: Warrior;
  opposingTeam: Warrior[];
};

export const BattleCompactTeamMember: FC<BattleCompactTeamMemberProps> = ({
  cdnBaseUrl,
  compact = false,
  isCurrentCharacter,
  member,
  opposingTeam,
}) => {
  return (
    <li
      className={cn("flex min-w-0 items-center gap-2", compact && "@2xl:pr-1")}
    >
      <div
        className={cn(
          "relative h-9 w-6 shrink-0 overflow-visible",
          member.isDead && "opacity-50 grayscale",
        )}
      >
        <PlayerTile
          player={member}
          className="absolute left-0 top-0 origin-top-left scale-75"
          cdnBaseUrl={cdnBaseUrl}
        />
      </div>
      <div
        className={cn(
          "min-w-0 flex-1 text-sm leading-tight",
          compact && "sr-only @2xl:not-sr-only",
        )}
      >
        <div className="flex min-w-0 items-center gap-1">
          <span
            className={cn(
              "truncate font-medium",
              isCurrentCharacter && BATTLE_TEXT_COLORS.team.friendly,
            )}
          >
            {member.name}
          </span>
          {member.isDead && <BattleWarriorStatusIcon status="dead" />}
          {member.surrendered && (
            <BattleWarriorStatusIcon status="surrendered" />
          )}
          {member.fled && <BattleWarriorStatusIcon status="fled" />}
        </div>
        <div className="mt-0.5 flex min-h-5 min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {formatLevel(member.lvl, member.prof)}
          </span>
          <BattleDamageTags warrior={member} opposingTeam={opposingTeam} />
        </div>
      </div>
    </li>
  );
};
