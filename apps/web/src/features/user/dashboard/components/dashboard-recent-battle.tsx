import { BattleListWarriorName } from "@/components/battle/battle-list-warrior-name";
import { TileChevron } from "@/components/common/tile-chevron";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { upperFirst } from "es-toolkit";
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
  const { rightTeam, duel } = getBattleTeams(battle);

  const opponents = rightTeam
    .map(({ name, lvl }) => `${name} (${lvl})`)
    .join(", ");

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
          <BattleListWarriorName
            name={opponents || t("statistics.recentBattles.unknownOpponent")}
            warrior={duel?.right}
            opponent={duel?.left}
            className="truncate text-sm font-semibold"
          />
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {upperFirst(battle.world)} ·{" "}
            <RelativeTime at={battle.createdAt} now={now} />
          </p>
        </div>
        <TileChevron />
      </Link>
      {actions}
    </li>
  );
}
