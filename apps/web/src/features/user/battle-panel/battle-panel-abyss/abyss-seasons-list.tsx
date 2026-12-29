import { TileChevron } from "@/components/common/tile-chevron";
import {
  formatBattleMetric,
  formatSignedBattleMetric,
} from "@lootlog/battle-ui/lib/value-utils";
import { battleRatingClass } from "../components/battle-rating-class";
import {
  getListTileLinkClassName,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
  WORKSPACE_LIST_TITLE_CLASS,
  WORKSPACE_LIST_META_CLASS,
} from "@lootlog/ui/lib/list-tile";
import {
  FILTERED_TABLE_HEADER_CLASS,
  RESULTS_TABLE_MEDIA_QUERY,
} from "@/components/common/page-sticky-table-header";
import { TanStackTableBody } from "@/components/ui/tanstack-table-body";
import { TanStackTableHeader } from "@/components/ui/tanstack-table-header";
import { coreTableFeatures } from "@/lib/tanstack-table-features";
import type { AbyssSeason } from "@/lib/api/battlelog-types";
import { Badge } from "@lootlog/ui/components/badge";
import { Table } from "@lootlog/ui/components/table";
import { Link } from "@tanstack/react-router";
import { type ColumnDef, useTable } from "@tanstack/react-table";
import { cn } from "cn";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMediaQuery } from "usehooks-ts";
import { BattleRecord } from "../components/battle-record";
import {
  formatOptionalBattleMetric,
  getAbyssSeasonRangeLabel,
} from "./abyss-formatters";
import { TableRowLinkCell } from "@/components/common/table-row-link-cell";

type AbyssSeasonsListProps = {
  characterId: string;
  seasons: AbyssSeason[];
};

const getColumnClassName = (columnId: string) => {
  if (columnId === "range") return "";

  if (columnId === "open") return "w-10";

  if (columnId === "totalBattles") return "w-20 text-right";

  if (columnId === "peakRating") return "w-36 text-right";

  return "w-24 text-right";
};

export function AbyssSeasonsList({
  characterId,
  seasons,
}: AbyssSeasonsListProps) {
  const { t } = useTranslation();
  const usesTable = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const latestSeasonId = seasons[0]?.id;

  const getSeasonLink = (season: AbyssSeason) =>
    ({
      to: "/@me/battle-panel/abyss/$seasonId",
      params: { seasonId: season.id },
      search: { characterId },
    }) as const;

  const renderRange = (season: AbyssSeason): ReactNode => (
    <span
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1",
        WORKSPACE_LIST_TITLE_CLASS,
      )}
    >
      <span className="whitespace-normal">
        {getAbyssSeasonRangeLabel(season)}
      </span>
      {season.id === latestSeasonId && (
        <Badge variant="secondary" size="sm">
          {t("battlePanel.abyss.latestSeason")}
        </Badge>
      )}
    </span>
  );

  const columns: ColumnDef<typeof coreTableFeatures, AbyssSeason>[] = [
    {
      id: "range",
      header: () => t("battlePanel.abyss.seasonsTable.range"),
      cell: ({ row: { original: season } }) => renderRange(season),
    },
    {
      id: "totalBattles",
      header: () => t("battlePanel.abyss.seasonsTable.totalBattles"),
      cell: ({ row: { original: season } }) =>
        formatBattleMetric(season.totalBattles),
    },
    {
      id: "record",
      header: () => t("battlePanel.abyss.seasonsTable.record"),
      cell: ({ row: { original: season } }) => (
        <BattleRecord wins={season.wins} losses={season.losses} />
      ),
    },
    {
      id: "winRate",
      header: () => t("battlePanel.abyss.seasonsTable.winRate"),
      cell: ({ row: { original: season } }) =>
        `${formatBattleMetric(season.winRate)}%`,
    },
    {
      id: "ratingDelta",
      header: () => t("battlePanel.abyss.seasonsTable.ratingDelta"),
      cell: ({ row: { original: season } }) => (
        <span className={battleRatingClass(season.totalRatingDelta)}>
          {formatSignedBattleMetric(season.totalRatingDelta)}
        </span>
      ),
    },
    {
      id: "peakRating",
      header: () => t("battlePanel.abyss.seasonsTable.peakRating"),
      cell: ({ row: { original: season } }) =>
        formatOptionalBattleMetric(season.peakRating),
    },
    {
      id: "points",
      header: () => t("battlePanel.abyss.seasonsTable.points"),
      cell: ({ row: { original: season } }) =>
        formatOptionalBattleMetric(season.totalPointsGained),
    },
    {
      id: "open",
      header: () => (
        <span className="sr-only">
          {t("battlePanel.abyss.seasonsTable.open")}
        </span>
      ),
      cell: () => (
        <span className="flex justify-end">
          <TileChevron />
        </span>
      ),
    },
  ];

  const table = useTable({
    features: coreTableFeatures,
    data: seasons,
    columns,
    getRowId: (season) => season.id,
  });

  if (!usesTable) {
    return (
      <ul>
        {seasons.map((season) => (
          <li key={season.id} data-list-tile className={LIST_TILE_RULE_CLASS}>
            <Link
              {...getSeasonLink(season)}
              className={cn(
                getListTileLinkClassName(false),
                LIST_TILE_HOVER_CLASS,
                "group/tile",
              )}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 tabular-nums">
                {renderRange(season)}
                <span
                  className={cn(
                    "flex flex-wrap items-baseline gap-x-2 sm:gap-x-3",
                    WORKSPACE_LIST_META_CLASS,
                  )}
                >
                  <BattleRecord wins={season.wins} losses={season.losses} />
                  <span>
                    <span className="sr-only">
                      {t("battlePanel.abyss.seasonsTable.winRate")}{" "}
                    </span>
                    {formatBattleMetric(season.winRate)}%
                  </span>
                  <span>
                    {t("battlePanel.abyss.stats.totalBattles", {
                      count: season.totalBattles,
                    })}
                  </span>
                  <span
                    className={cn(
                      "ml-auto font-medium",
                      battleRatingClass(season.totalRatingDelta),
                    )}
                  >
                    {t("battlePanel.abyss.ratingValue", {
                      value: formatSignedBattleMetric(season.totalRatingDelta),
                    })}
                  </span>
                </span>
              </span>
              <TileChevron />
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Table className="border-b">
      <TanStackTableHeader
        table={table}
        className={FILTERED_TABLE_HEADER_CLASS}
        rowClassName="border-b-1! border-border"
        getHeadClassName={(header) => getColumnClassName(header.column.id)}
      />
      <TanStackTableBody
        table={table}
        rowHeaderColumnId="range"
        rowClassName="group/tile h-14 border-b border-border hover:bg-muted/40"
        getCellClassName={(cell) =>
          cn(
            "relative tabular-nums",
            getColumnClassName(cell.column.id),
            cell.column.id === "record" && "font-medium",
          )
        }
        renderCellContent={(cell, content) => (
          <TableRowLinkCell
            fill
            link={getSeasonLink(cell.row.original)}
            primary={cell.column.id === "range"}
            label={getAbyssSeasonRangeLabel(cell.row.original)}
          >
            {content}
          </TableRowLinkCell>
        )}
      />
    </Table>
  );
}
