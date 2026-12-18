import { BattleWarriorLine } from "@/components/battle/battle-warrior-line";
import { TileChevron } from "@/components/common/tile-chevron";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { upperFirst } from "es-toolkit";
import { formatCharacterLabel } from "@lootlog/domain/profession";
import { RelativeTime } from "@/components/common/relative-time";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import {
  getListTileLinkClassName,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { BattlesListResponseDtoBattlesItem } from "@lootlog/client/battlelog";
import {
  getBattleResult,
  getBattleTeams,
} from "@/components/battle/utils/battle-result-presentation";
import { BattleResultStatus } from "@/components/battle/battle-result-status";

export function DashboardRecentBattle({
  battle,
  now,
  actions,
}: {
  battle: BattlesListResponseDtoBattlesItem;
  now: number;
  actions: ReactNode;
}) {
  const { t } = useTranslation();
  const { rightTeam, userWarrior, duel } = getBattleTeams(battle);
  const [soloOpponent] = rightTeam;

  const opponents = rightTeam.map(formatCharacterLabel).join(", ");

  return (
    <li
      className={cn(
        "@container flex min-w-0 items-stretch",
        LIST_TILE_HOVER_CLASS,
        LIST_TILE_RULE_CLASS,
      )}
    >
      <Link
        to="/@me/battle-panel/battles/$battleId"
        params={{ battleId: battle.id }}
        className={cn(getListTileLinkClassName(true), "group/tile")}
      >
        <BattleResultStatus result={getBattleResult(battle)} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 @lg:flex-row @lg:items-center @lg:gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {userWarrior && (
              <BattleWarriorLine
                warrior={userWarrior}
                opposingWarrior={duel?.right}
              />
            )}
            {rightTeam.length === 1 && soloOpponent ? (
              <BattleWarriorLine
                warrior={soloOpponent}
                opposingWarrior={duel?.left}
              />
            ) : (
              <p
                className="flex min-h-7 items-center pl-9 text-sm font-semibold"
                title={opponents}
              >
                <span className="truncate">
                  {opponents || t("statistics.recentBattles.unknownOpponent")}
                </span>
              </p>
            )}
          </div>
          <p className="flex shrink-0 gap-x-1 pl-9 text-xs leading-tight text-muted-foreground @lg:flex-col @lg:items-end @lg:gap-y-0.5 @lg:pl-0">
            <RelativeTime at={battle.createdAt} now={now} />
            <span aria-hidden className="@lg:hidden">
              ·
            </span>
            <span>{upperFirst(battle.world)}</span>
          </p>
        </div>
        <TileChevron />
      </Link>
      {actions}
    </li>
  );
}
