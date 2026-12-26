import { BattleDamageTags } from "@/components/battle/battle-damage-tags";
import { formatLevel } from "@lootlog/domain/profession";
import { PlayerTile } from "@/components/tiles/player-tile";
import { PlayerTooltipContent } from "@/components/tiles/player-tooltip-content";
import type { BattleListWarrior } from "@/lib/api/battlelog-types";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import { BATTLE_SURFACE_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { formatBattleTeamNames } from "@/components/battle/utils/battle-result-presentation";

type BattlePanelTeamSummaryProps = {
  className?: string;
  maxVisibleWarriors?: number;
  team: BattleListWarrior[];
  userWarrior?: BattleListWarrior;
  opponent?: BattleListWarrior;
};

const getVisibleWarriorCount = (teamSize: number, maxVisible: number) =>
  teamSize > maxVisible ? maxVisible - 1 : teamSize;

const renderSprite = (
  warrior: BattleListWarrior,
  isUserWarrior: boolean,
  isInGroup: boolean,
) => (
  <div
    key={warrior.originalId}
    className={cn(
      "relative h-9 w-6 shrink-0 rounded-sm",
      isUserWarrior && BATTLE_SURFACE_COLORS.team.userWarrior,
      isInGroup && "z-1",
    )}
  >
    <PlayerTile player={warrior} size="compact" />
  </div>
);

export const BattlePanelTeamSummary = ({
  className,
  maxVisibleWarriors = 8,
  team,
  userWarrior,
  opponent,
}: BattlePanelTeamSummaryProps) => {
  const isUserWarrior = (warrior: BattleListWarrior) =>
    warrior.originalId === userWarrior?.originalId;

  const [soloWarrior] = team;

  if (team.length === 1 && soloWarrior) {
    return (
      <div className={cn("flex min-w-0 items-center gap-2", className)}>
        {renderSprite(soloWarrior, false, false)}
        <div className="flex min-w-0 flex-col leading-tight">
          <span
            className="truncate text-sm font-semibold"
            title={soloWarrior.name}
          >
            {soloWarrior.name}
          </span>
          <div className="flex min-h-5 flex-wrap items-center gap-x-1.5">
            <span className="text-xs tabular-nums text-muted-foreground">
              {formatLevel(soloWarrior.lvl, soloWarrior.prof)}
            </span>
            {opponent && (
              <BattleDamageTags
                warrior={soloWarrior}
                opposingTeam={[opponent]}
                className="relative z-1 max-w-full flex-wrap"
                badgeProps={{ tabIndex: -1 }}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  const orderedTeam = [
    ...team.filter(isUserWarrior),
    ...team.filter((warrior) => !isUserWarrior(warrior)),
  ];

  const visibleCount = getVisibleWarriorCount(team.length, maxVisibleWarriors);
  const visibleWarriors = orderedTeam.slice(0, visibleCount);
  const hiddenWarriors = orderedTeam.slice(visibleCount);

  return (
    <div
      className={cn("flex min-w-0 flex-wrap items-center gap-0.5", className)}
    >
      <span className="sr-only">{formatBattleTeamNames(orderedTeam)}</span>
      {visibleWarriors.map((warrior) =>
        renderSprite(warrior, isUserWarrior(warrior), true),
      )}
      {hiddenWarriors.length > 0 && (
        <Tooltip>
          <TooltipTrigger
            render={
              <span
                aria-hidden="true"
                className="relative z-1 flex h-9 min-w-6 shrink-0 items-center justify-center rounded-sm border border-border bg-muted/40 px-1 text-2xs font-semibold tabular-nums text-muted-foreground"
              >
                +{hiddenWarriors.length}
              </span>
            }
          />
          <TooltipContent className="flex flex-col gap-0.5">
            {hiddenWarriors.map((warrior) => (
              <PlayerTooltipContent
                key={warrior.originalId}
                name={warrior.name}
                lvl={warrior.lvl}
                prof={warrior.prof}
              />
            ))}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
};
