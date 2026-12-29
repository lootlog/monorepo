import { BattleRecord } from "./battle-record";
import { battleRatingClass } from "./battle-rating-class";
import {
  formatBattleMetric,
  formatSignedBattleMetric,
} from "@lootlog/battle-ui/lib/value-utils";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { BattlePanelH2hOpponentSummary } from "@/features/user/battle-panel/components/battle-panel-h2h-opponent-summary";
import type { HeadToHeadRecord } from "@/lib/api/battlelog-types";
import { getRelativeTime } from "@/utils/date/get-relative-time";
import { Link, type LinkProps } from "@tanstack/react-router";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

type BattleOpponentRowProps = {
  record: HeadToHeadRecord;
  link: LinkProps;
  rated?: boolean;
};

export const BattleOpponentRow = ({
  record,
  link,
  rated = false,
}: BattleOpponentRowProps) => {
  const { t } = useTranslation();
  const ratingDelta = record.totalRatingDelta ?? 0;

  return (
    <li data-list-tile className={LIST_TILE_RULE_CLASS}>
      <Link
        {...link}
        className={cn(
          "flex min-h-14 min-w-0 items-center gap-3 py-1.5 focus-ring-inset",
          LIST_TILE_HOVER_CLASS,
          LIST_TILE_INSET_CLASS,
        )}
      >
        <BattlePanelH2hOpponentSummary
          record={record}
          className="min-w-0 flex-1"
        />
        <span className="hidden w-28 shrink-0 text-right text-xs text-muted-foreground lg:block">
          {getRelativeTime(record.lastBattleDate)}
        </span>
        {rated && (
          <span
            className={cn(
              "w-12 shrink-0 text-right text-sm font-medium tabular-nums",
              battleRatingClass(ratingDelta),
            )}
          >
            <span className="sr-only">
              {t("battlePanel.statistics.columns.totalRatingDelta")}:{" "}
            </span>
            {formatSignedBattleMetric(ratingDelta)}
          </span>
        )}
        <span className="min-w-16 shrink-0 text-right text-sm font-semibold tabular-nums">
          <span className="sr-only">
            {t("battlePanel.statistics.columns.winLoss")}:{" "}
          </span>
          <BattleRecord wins={record.wins} losses={record.losses} />
        </span>
        <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
          <span className="sr-only">
            {t("battlePanel.statistics.columns.winRate")}:{" "}
          </span>
          {formatBattleMetric(record.winRate)}%
        </span>
      </Link>
    </li>
  );
};
