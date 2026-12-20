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
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { BattlesListResponseDtoBattlesItem } from "@lootlog/client/battlelog";
import { getBattleTeams } from "@/components/battle/utils/battle-result-presentation";
import { BattleResultStatus } from "@/components/battle/battle-result-status";

const META_GROUP_CLASS =
  "relative flex min-h-5 items-center gap-1 pl-3 before:absolute before:left-1 before:content-['·']";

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
        "flex min-w-0 items-stretch",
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
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className="truncate text-sm font-semibold"
              title={opponentName}
            >
              {opponentName}
            </span>
            {soloOpponent && (
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {formatLevel(soloOpponent.lvl, soloOpponent.prof)}
              </span>
            )}
            {userDuelWarrior && opponentDuelWarrior && (
              <BattleDamageTags
                warrior={opponentDuelWarrior}
                opposingTeam={[userDuelWarrior]}
                className="relative z-1"
                badgeProps={{ tabIndex: -1 }}
              />
            )}
          </div>
          <div className="mt-0.5 overflow-hidden text-xs text-muted-foreground">
            <div className="-ml-3 flex flex-wrap">
              {userWarrior && (
                <div className={cn(META_GROUP_CLASS, "max-w-full min-w-0")}>
                  <span
                    className="truncate font-medium"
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
              <div className={META_GROUP_CLASS}>{upperFirst(battle.world)}</div>
              <div className={META_GROUP_CLASS}>
                <RelativeTime at={battle.createdAt} now={now} />
              </div>
            </div>
          </div>
        </div>
        <TileChevron />
      </Link>
      {actions}
    </li>
  );
}
