import { formatSignedBattleMetric } from "@lootlog/battle-ui/lib/value-utils";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { BattleMatchup } from "./battle-matchup";
import { BattleTime } from "./battle-time";
import { battleRatingClass } from "./battle-rating-class";
import { formatDuration } from "@/utils/date/format-duration";
import type { PlayerVsPlayerBattle } from "@/lib/api/battlelog-types";
import { Link, type LinkOptions } from "@tanstack/react-router";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { getPlayerVsPlayerBattleResult } from "@lootlog/battle-ui/lib/battle-result";
import { BattlePanelPvpWarriorSummary } from "./battle-panel-pvp-warrior-summary";
import { BattleResultStatus } from "@/components/battle/battle-result-status";

type BattlePanelPvpBattleCardProps = {
  battle: PlayerVsPlayerBattle;
  link: LinkOptions;
};

export const BattlePanelPvpBattleCard = ({
  battle,
  link,
}: BattlePanelPvpBattleCardProps) => {
  const { t } = useTranslation();
  const result = getPlayerVsPlayerBattleResult(battle);
  const { ratingDelta } = battle;

  return (
    <Link
      {...link}
      data-list-tile
      className={cn(
        "block w-full py-3 text-left focus-ring-inset",
        LIST_TILE_HOVER_CLASS,
        LIST_TILE_RULE_CLASS,
        LIST_TILE_INSET_CLASS,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <BattleResultStatus result={result} showLabel />
        <span className="text-xs tabular-nums text-muted-foreground">
          <span className="sr-only">
            {t("battlePanel.statistics.columns.duration")}
          </span>
          {formatDuration(Math.floor(battle.duration), "compact")}
        </span>
        <BattleTime createdAt={battle.createdAt} />
      </div>
      <BattleMatchup
        team={
          <>
            <BattlePanelPvpWarriorSummary
              warrior={battle.userWarrior}
              opposingWarrior={battle.opponentWarrior}
              className="max-w-full"
            />
            {(battle.userRating !== null || ratingDelta !== null) && (
              <div className="ml-8 flex flex-wrap items-baseline gap-x-1 text-xs tabular-nums text-muted-foreground">
                <span>
                  {t("battlePanel.abyss.seasonsTable.ratingDelta")}{" "}
                  {battle.userRating}
                </span>
                {ratingDelta !== null && (
                  <span
                    className={cn(
                      "text-xs font-semibold tabular-nums",
                      battleRatingClass(ratingDelta),
                    )}
                  >
                    <span className="sr-only">
                      {t("battlePanel.statistics.columns.ratingDelta")}
                    </span>
                    ({formatSignedBattleMetric(ratingDelta)})
                  </span>
                )}
              </div>
            )}
          </>
        }
        opponents={
          <>
            <BattlePanelPvpWarriorSummary
              warrior={battle.opponentWarrior}
              opposingWarrior={battle.userWarrior}
              className="max-w-full"
            />
            {battle.opponentRating !== null && (
              <div className="ml-8 text-xs tabular-nums text-muted-foreground">
                {t("battlePanel.abyss.seasonsTable.ratingDelta")}{" "}
                {battle.opponentRating}
              </div>
            )}
          </>
        }
      />
    </Link>
  );
};
