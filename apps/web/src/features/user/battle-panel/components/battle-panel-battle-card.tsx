import { getBattleResult } from "@lootlog/battle-ui/lib/battle-result";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { BattleListItem } from "@/lib/api/battlelog-types";
import { upperFirst } from "es-toolkit";
import { getRelativeTime } from "@/utils/date/get-relative-time";
import { Badge } from "@lootlog/ui/components/badge";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { cn } from "cn";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { getBattleTeams } from "@/components/battle/utils/battle-result-presentation";
import { BattlePanelTeamSummary } from "./battle-panel-team-summary";
import { BattleResultStatus } from "@/components/battle/battle-result-status";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

type BattlePanelBattleCardProps = {
  actions?: ReactNode;
  battle: BattleListItem;
  isChecked: boolean;
  onSelectionChange: (battleId: string, selected: boolean) => void;
};

export const BattlePanelBattleCard = ({
  actions,
  battle,
  isChecked,
  onSelectionChange,
}: BattlePanelBattleCardProps) => {
  const { t } = useTranslation();
  const { leftTeam, rightTeam, userWarrior, duel } = getBattleTeams(battle);
  const result = getBattleResult(battle);
  const exactTime = timestampToDate(battle.createdAt);

  return (
    <article
      data-list-tile
      className={cn(
        "relative py-3",
        LIST_TILE_HOVER_CLASS,
        LIST_TILE_RULE_CLASS,
        LIST_TILE_INSET_CLASS,
        isChecked && "bg-primary/10 ring-1 ring-inset ring-primary/45",
      )}
    >
      <div className="flex items-center gap-3">
        <Checkbox
          checked={isChecked}
          aria-label={t("battlePanel.bulk.selectRow")}
          className="relative z-10"
          onCheckedChange={(checked) =>
            onSelectionChange(battle.id, checked === true)
          }
        />
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <BattleResultStatus result={result} showLabel />
          <Badge variant="outline" className="max-w-[96px] truncate">
            {upperFirst(battle.world)}
          </Badge>
          <div className="ml-auto flex shrink-0 flex-col items-end gap-0.5 leading-tight">
            <span className="text-xs font-medium">
              {getRelativeTime(battle.createdAt)}
            </span>
            <time
              dateTime={battle.createdAt}
              className="text-xs tabular-nums text-muted-foreground"
            >
              {exactTime}
            </time>
          </div>
        </div>
        {actions && <div className="relative z-10">{actions}</div>}
      </div>
      <Link
        to="/@me/battle-panel/battles/$battleId"
        params={{ battleId: battle.id }}
        preload={false}
        className="mt-3 block rounded-sm text-left focus-ring after:absolute after:inset-0 focus-visible:ring-offset-2"
      >
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <div className="min-w-0">
            <p className="mb-1 text-xs text-muted-foreground">
              {t("battlePanel.list.columns.yourTeam")}
            </p>
            <BattlePanelTeamSummary
              team={leftTeam}
              opponent={duel?.right}
              userWarrior={userWarrior}
              maxVisibleWarriors={5}
            />
          </div>
          <div className="min-w-0">
            <p className="mb-1 text-xs text-muted-foreground">
              {t("battlePanel.list.columns.opponents")}
            </p>
            <BattlePanelTeamSummary
              team={rightTeam}
              opponent={duel?.left}
              maxVisibleWarriors={5}
            />
          </div>
        </div>
      </Link>
    </article>
  );
};
