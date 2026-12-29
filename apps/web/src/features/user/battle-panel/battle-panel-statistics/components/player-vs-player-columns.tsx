import { formatSignedBattleMetric } from "@lootlog/battle-ui/lib/value-utils";
import i18n from "@/i18n/config";
import { battleRatingClass } from "../../components/battle-rating-class";
import { formatDuration } from "@/utils/date/format-duration";
import { EMPTY_VALUE } from "@/constants/empty-value";
import { getPlayerVsPlayerBattleResult } from "@lootlog/battle-ui/lib/battle-result";
import { BattlePanelPvpWarriorSummary } from "@/features/user/battle-panel/components/battle-panel-pvp-warrior-summary";
import { BattleResultStatus } from "@/components/battle/battle-result-status";
import type { PlayerVsPlayerBattle } from "@/lib/api/battlelog-types";
import { getRelativeTime } from "@/utils/date/get-relative-time";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import type { ColumnDef } from "@tanstack/react-table";
import type { coreTableFeatures } from "@/lib/tanstack-table-features";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

const playerVsPlayerColumns: ColumnDef<
  typeof coreTableFeatures,
  PlayerVsPlayerBattle
>[] = [
  {
    id: "result",
    header: () => (
      <div className="text-center">
        {i18n.t("battlePanel.statistics.columns.result")}
      </div>
    ),
    cell: ({ row }) => {
      return (
        <div className="flex justify-center">
          <BattleResultStatus
            showLabel
            result={getPlayerVsPlayerBattleResult(row.original)}
          />
        </div>
      );
    },
    enableSorting: false,
  },
  {
    id: "userWarrior",
    header: i18n.t("battlePanel.list.columns.yourTeam"),
    cell: ({ row }) => (
      <BattlePanelPvpWarriorSummary
        warrior={row.original.userWarrior}
        opposingWarrior={row.original.opponentWarrior}
        className="max-w-[280px]"
      />
    ),
    enableSorting: false,
  },
  {
    id: "opponentWarrior",
    header: i18n.t("battlePanel.list.columns.opponents"),
    cell: ({ row }) => (
      <BattlePanelPvpWarriorSummary
        warrior={row.original.opponentWarrior}
        opposingWarrior={row.original.userWarrior}
        className="max-w-[280px]"
      />
    ),
    enableSorting: false,
  },
  {
    accessorKey: "ratingDelta",
    header: () => (
      <div className="text-center">
        {i18n.t("battlePanel.statistics.columns.ratingDelta")}
      </div>
    ),
    cell: ({ row }) => {
      const delta = row.original.ratingDelta;

      if (delta === null) {
        return (
          <div className="text-center text-muted-foreground">{EMPTY_VALUE}</div>
        );
      }

      return (
        <div className="text-center">
          <span className={cn("font-medium", battleRatingClass(delta))}>
            {formatSignedBattleMetric(delta)}
          </span>
        </div>
      );
    },
    enableSorting: false,
  },
  {
    accessorKey: "userRating",
    header: () => (
      <div className="text-center">
        {i18n.t("battlePanel.statistics.columns.yourRating")}
      </div>
    ),
    cell: ({ row }) => (
      <div className="text-center font-medium">
        {row.original.userRating ?? EMPTY_VALUE}
      </div>
    ),
    enableSorting: false,
  },
  {
    accessorKey: "opponentRating",
    header: () => (
      <div className="text-center">
        {i18n.t("battlePanel.statistics.columns.opponentRating")}
      </div>
    ),
    cell: ({ row }) => (
      <div className="text-center font-medium">
        {row.original.opponentRating ?? EMPTY_VALUE}
      </div>
    ),
    enableSorting: false,
  },
  {
    accessorKey: "duration",
    header: () => (
      <div className="text-center">
        {i18n.t("battlePanel.statistics.columns.duration")}
      </div>
    ),
    cell: ({ row }) => (
      <div className="text-center">
        {formatDuration(Math.floor(row.original.duration), "compact")}
      </div>
    ),
    enableSorting: false,
  },
  {
    accessorKey: "createdAt",
    header: () => (
      <div className="text-right">
        {i18n.t("battlePanel.statistics.columns.date")}
      </div>
    ),
    cell: ({ row }) => {
      const exactTime = timestampToDate(row.original.createdAt);

      return (
        <div className="flex min-w-0 justify-end">
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="max-w-full truncate text-xs font-medium text-muted-foreground">
                  {getRelativeTime(row.original.createdAt)}
                </span>
              }
            />
            <TooltipContent>{exactTime}</TooltipContent>
          </Tooltip>
        </div>
      );
    },
    enableSorting: false,
  },
];

export const getPlayerVsPlayerColumns = (battles: PlayerVsPlayerBattle[]) =>
  playerVsPlayerColumns.filter((column) => {
    if (!("accessorKey" in column)) return true;
    const key = column.accessorKey;

    switch (key) {
      case "ratingDelta":
        return battles.some((battle) => battle.ratingDelta !== null);
      case "userRating":
        return battles.some((battle) => battle.userRating !== null);
      case "opponentRating":
        return battles.some((battle) => battle.opponentRating !== null);
      default:
        return true;
    }
  });
