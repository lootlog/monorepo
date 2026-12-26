import { getBattleResult } from "@lootlog/battle-ui/lib/battle-result";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { BattleListItem } from "@/lib/api/battlelog-types";
import { BattleTags, type BattleTagActions } from "./battle-tags";
import { BattleTime } from "./battle-time";

import { Checkbox } from "@lootlog/ui/components/checkbox";
import { cn } from "cn";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { getBattleTeams } from "@/components/battle/utils/battle-result-presentation";
import { BattlePanelTeamSummary } from "./battle-panel-team-summary";
import { BattleResultStatus } from "@/components/battle/battle-result-status";

type BattlePanelBattleCardProps = {
  tagActions: BattleTagActions;
  actions?: ReactNode;
  battle: BattleListItem;
  isChecked: boolean;
  onSelectionChange: (battleId: string, selected: boolean) => void;
};

export const BattlePanelBattleCard = ({
  tagActions,
  actions,
  battle,
  isChecked,
  onSelectionChange,
}: BattlePanelBattleCardProps) => {
  const { t } = useTranslation();
  const { leftTeam, rightTeam, userWarrior, duel } = getBattleTeams(battle);
  const result = getBattleResult(battle);

  return (
    <article
      data-list-tile
      className={cn(
        "relative py-3",
        LIST_TILE_HOVER_CLASS,
        LIST_TILE_RULE_CLASS,
        LIST_TILE_INSET_CLASS,
        isChecked && "bg-primary/10 hover:bg-primary/15",
      )}
    >
      <div className="flex items-center gap-2">
        <Checkbox
          checked={isChecked}
          aria-label={t("battlePanel.bulk.selectRow")}
          className="relative z-10"
          onCheckedChange={(checked) =>
            onSelectionChange(battle.id, checked === true)
          }
        />
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <BattleResultStatus result={result} showLabel />
            <BattleTags battle={battle} {...tagActions} />
          </div>
          <BattleTime createdAt={battle.createdAt} />
        </div>
        {actions && <div className="relative z-10">{actions}</div>}
      </div>
      <Link
        to="/@me/battle-panel/battles/$battleId"
        params={{ battleId: battle.id }}
        preload={false}
        className="mt-2 block rounded-sm text-left focus-ring after:absolute after:inset-0 focus-visible:ring-offset-2"
      >
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <div className="min-w-0">
            <p className="mb-1 text-xs font-medium text-muted-foreground">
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
            <p className="mb-1 text-xs font-medium text-muted-foreground">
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
