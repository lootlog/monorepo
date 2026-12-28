import {
  formatSignedBattleMetric,
  formatBattleMetric,
} from "@lootlog/battle-ui/lib/value-utils";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { BattlePanelH2hOpponentSummary } from "@/features/user/battle-panel/components/battle-panel-h2h-opponent-summary";
import { BattleLastResult } from "@/features/user/battle-panel/components/battle-last-result";
import { battleRatingClass } from "@/features/user/battle-panel/components/battle-rating-class";
import { BattleRecord } from "./battle-record";
import type { HeadToHeadRecord } from "@/lib/api/battlelog-types";
import { Link, type LinkOptions } from "@tanstack/react-router";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

type BattlePanelH2hCardProps = {
  record: HeadToHeadRecord;
  showRatingDelta?: boolean;
  link: LinkOptions | undefined;
};

export const BattlePanelH2hCard = ({
  record,
  showRatingDelta = false,
  link,
}: BattlePanelH2hCardProps) => {
  const { t } = useTranslation();
  const totalRatingDelta = record.totalRatingDelta ?? 0;

  const className = cn(
    "block w-full py-3 text-left focus-ring-inset",
    LIST_TILE_HOVER_CLASS,
    LIST_TILE_RULE_CLASS,
    LIST_TILE_INSET_CLASS,
  );

  const content = (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
      <BattlePanelH2hOpponentSummary record={record} />
      <div className="text-right font-semibold text-sm tabular-nums">
        <BattleRecord wins={record.wins} losses={record.losses} />
        <div className="text-xs text-muted-foreground font-normal">
          <span className="sr-only">
            {t("battlePanel.statistics.columns.winRate")}
          </span>
          {formatBattleMetric(record.winRate)}% ·{" "}
          {t("battlePanel.abyss.stats.totalBattles", {
            count: record.totalBattles,
          })}
        </div>
      </div>
      <div className="pl-8">
        <BattleLastResult record={record} />
      </div>
      {showRatingDelta && (
        <span
          className={cn(
            "text-xs text-right font-medium tabular-nums",
            battleRatingClass(totalRatingDelta),
          )}
        >
          {t("battlePanel.abyss.ratingValue", {
            value: formatSignedBattleMetric(totalRatingDelta),
          })}
        </span>
      )}
    </div>
  );

  return link ? (
    <Link {...link} data-list-tile className={className}>
      {content}
    </Link>
  ) : (
    <div data-list-tile className={className}>
      {content}
    </div>
  );
};
