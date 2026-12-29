import { getBattleResult } from "@lootlog/battle-ui/lib/battle-result";
import { BattleDamageTags } from "@/components/battle/battle-damage-tags";
import { TileChevron } from "@/components/common/tile-chevron";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { upperFirst } from "es-toolkit";
import { formatCharacterLabel, formatLevel } from "@lootlog/domain/profession";
import { RelativeTime } from "@/components/common/relative-time";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import {
  getListTileLinkClassName,
  LIST_TILE_RULE_CLASS,
  WORKSPACE_LIST_TITLE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { BattlesListResponseDtoBattlesItem } from "@lootlog/client/battlelog";
import { getBattleTeams } from "@/components/battle/utils/battle-result-presentation";
import { BattleResultStatus } from "@/components/battle/battle-result-status";

export function DashboardRecentBattle({
  battle,
  arriving,
  now,
  actions,
}: {
  arriving: boolean;
  battle: BattlesListResponseDtoBattlesItem;
  now: number;
  actions: ReactNode;
}) {
  const { t } = useTranslation();
  const { rightTeam, userWarrior, duel } = getBattleTeams(battle);
  const soloOpponent = rightTeam.length === 1 ? rightTeam[0] : undefined;

  const userDuelWarrior = duel?.left;
  const opponentDuelWarrior = duel?.right;

  const opponentName =
    soloOpponent?.name ??
    (rightTeam.map(formatCharacterLabel).join(", ") ||
      t("statistics.recentBattles.unknownOpponent"));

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
        className={cn(getListTileLinkClassName(true, "compact"), "group/tile")}
      >
        <BattleResultStatus
          className={arriving ? "battle-result-arrival" : undefined}
          result={getBattleResult(battle)}
        />
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 @max-[26rem]:col-span-2">
            <span className="min-w-0">
              <span
                className={cn(
                  WORKSPACE_LIST_TITLE_CLASS,
                  !soloOpponent && "line-clamp-2",
                )}
                title={opponentName}
              >
                {opponentName}
              </span>
              {soloOpponent && (
                <>
                  {" "}
                  <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                    {formatLevel(soloOpponent.lvl, soloOpponent.prof)}
                  </span>
                </>
              )}
            </span>
            {userDuelWarrior && opponentDuelWarrior && (
              <BattleDamageTags
                warrior={opponentDuelWarrior}
                opposingTeam={[userDuelWarrior]}
                className="relative z-1"
                badgeProps={{ tabIndex: -1 }}
              />
            )}
          </div>
          <div className="row-start-2 flex min-h-5 min-w-0 @max-[26rem]:col-span-2 items-center gap-1 text-xs text-muted-foreground">
            {userWarrior && (
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-1">
                <span
                  className="wrap-anywhere font-medium"
                  title={userWarrior.name}
                >
                  {userWarrior.name}
                </span>
                <span className="shrink-0 tabular-nums">
                  {formatLevel(userWarrior.lvl, userWarrior.prof)}
                </span>
                {userDuelWarrior && opponentDuelWarrior && (
                  <BattleDamageTags
                    warrior={userDuelWarrior}
                    opposingTeam={[opponentDuelWarrior]}
                    className="relative z-1"
                    badgeProps={{ tabIndex: -1 }}
                  />
                )}
              </div>
            )}
          </div>
          <span className="col-start-2 row-start-2 wrap-anywhere text-right text-xs text-muted-foreground @max-[26rem]:col-start-1 @max-[26rem]:row-start-3 @max-[26rem]:text-left">
            {upperFirst(battle.world)}
          </span>
          <RelativeTime
            className="col-start-2 row-start-1 text-right tabular-nums @max-[26rem]:row-start-3"
            at={battle.createdAt}
            now={now}
          />
        </div>
        <TileChevron />
      </Link>
      {actions}
    </li>
  );
}
