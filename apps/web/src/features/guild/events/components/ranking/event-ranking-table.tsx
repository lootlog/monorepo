import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { placeRankings, type RankingMetric } from "./event-ranking-selection";
import {
  FILTERED_TABLE_HEADER_CLASS,
  RESULTS_TABLE_MEDIA_QUERY,
} from "@/components/common/page-sticky-table-header";
import { useMediaQuery } from "usehooks-ts";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { RankBadge } from "@/components/common/rank-badge";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type ColumnDef, useTable } from "@tanstack/react-table";
import { Trophy } from "lucide-react";
import { Table } from "@lootlog/ui/components/table";
import { cn } from "cn";
import { TanStackTableBody } from "@/components/ui/tanstack-table-body";
import { TanStackTableHeader } from "@/components/ui/tanstack-table-header";
import type { EventRanking } from "@/lib/api/event-types";
import { EventRankingLinkCell } from "./event-ranking-link-cell";
import { useRankingPointsEdit } from "./use-ranking-points-edit";
import { EventRankingActions } from "./event-ranking-actions";
import { EventRankingPoints } from "./event-ranking-points";
import { EventRankingPointsDialog } from "./event-ranking-points-dialog";
import { EventRankingTiles } from "./event-ranking-tiles";
import { RankingMemberName } from "./ranking-member-name";
import { coreTableFeatures } from "@/lib/tanstack-table-features";
import { EMPTY_VALUE } from "@/constants/empty-value";
import { VIEWER_ROW_CLASS } from "@/components/common/viewer-row";
import { formatDuration } from "@/utils/date/format-duration";

type EventRankingTableProps = {
  rankings: EventRanking[];
  onClearFilters?: () => void;
  metric?: RankingMetric;
  guildId: string;
  eventId: string;
  canEdit?: boolean;
  canViewHistory?: boolean;
  currentMemberId?: number;
};

const getColumnClassName = (columnId: string) => {
  if (columnId === "position") {
    return "w-16 px-0 text-center";
  }

  if (columnId === "member") {
    return "min-w-0";
  }

  if (columnId === "kills") {
    return "w-24 text-right";
  }

  if (columnId === "time") {
    return "w-28 text-right";
  }

  if (columnId === "afk") {
    return "w-20 text-right";
  }

  if (columnId === "points") {
    return "w-36 text-right";
  }

  if (columnId === "actions") {
    return "w-12 text-right";
  }

  return "";
};

export const EventRankingTable = ({
  rankings,
  onClearFilters,
  metric = "totalPoints",
  guildId,
  eventId,
  canEdit = false,
  canViewHistory = false,
  currentMemberId,
}: EventRankingTableProps) => {
  const { t } = useTranslation();
  const usesTable = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const [editingRankingId, setEditingRankingId] = useState<string | null>(null);

  const editingRanking = rankings.find(
    (ranking) => ranking.id === editingRankingId,
  );

  const { editPoints, isEditPending } = useRankingPointsEdit(guildId, eventId);

  const placedRankings = placeRankings(rankings, metric);

  const places = new Map(
    placedRankings.map(({ ranking, place }) => [ranking.id, place]),
  );

  const allColumns: ColumnDef<typeof coreTableFeatures, EventRanking>[] = [
    {
      id: "position",
      header: () => (
        <span
          aria-label={t("events.ranking.position")}
          title={t("events.ranking.position")}
        >
          #
        </span>
      ),
      cell: ({ row }) => (
        <RankBadge rank={places.get(row.original.id) ?? row.index + 1} />
      ),
      enableSorting: false,
    },
    {
      id: "member",
      header: t("events.ranking.player"),
      cell: ({ row }) => (
        <RankingMemberName
          ranking={row.original}
          guildId={guildId}
          eventId={eventId}
          nameClassName="text-sm font-semibold whitespace-normal wrap-anywhere"
        />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "totalKills",
      id: "kills",
      header: t("events.period.totalKills"),
      cell: ({ row }) => (
        <span
          className={cn(
            "block text-right text-sm tabular-nums",
            metric === "totalKills" && "font-bold text-primary",
          )}
        >
          {row.original.totalKills}
        </span>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "totalTimeSeconds",
      id: "time",
      header: t("events.ranking.time"),
      cell: ({ row }) => (
        <span
          className={cn(
            "block text-right text-sm tabular-nums",
            metric === "totalTimeSeconds" && "font-bold text-primary",
          )}
        >
          {formatDuration(row.original.totalTimeSeconds, "human")}
        </span>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "avgAfkPercentage",
      id: "afk",
      header: t("events.ranking.afk"),
      cell: ({ row }) => {
        const afkPercentage = Math.round(row.original.avgAfkPercentage);

        if (afkPercentage === 0) {
          return (
            <span className="block text-right text-muted-foreground">
              {EMPTY_VALUE}
            </span>
          );
        }

        return (
          <span className="block text-right text-sm text-muted-foreground tabular-nums">
            {afkPercentage}%
          </span>
        );
      },
      enableSorting: false,
    },
    {
      accessorKey: "totalPoints",
      id: "points",
      header: () => (
        <span className="block text-right">{t("events.ranking.points")}</span>
      ),
      cell: ({ row }) => (
        <div className="px-2">
          <EventRankingPoints
            highlighted={metric === "totalPoints"}
            ranking={row.original}
            canViewHistory={canViewHistory}
          />
        </div>
      ),
      enableSorting: false,
    },
    {
      id: "actions",
      header: () => (
        <span className="sr-only">{t("events.ranking.actions")}</span>
      ),
      cell: ({ row }) => (
        <EventRankingActions
          canEdit={canEdit}
          onEditPoints={() => setEditingRankingId(row.original.id)}
          isEditPending={isEditPending}
        />
      ),
      enableSorting: false,
    },
  ];

  const table = useTable({
    features: coreTableFeatures,
    data: placedRankings.map(({ ranking }) => ranking),
    columns: allColumns,
    getRowId: (ranking) => ranking.id,
  });

  if (rankings.length === 0) {
    return (
      <div className="p-3">
        <EmptyState
          fill
          scene={onClearFilters ? "search" : "ranking"}
          icon={Trophy}
          title={t("events.ranking.noRanking")}
          action={
            onClearFilters && <ClearFiltersButton onClear={onClearFilters} />
          }
        />
      </div>
    );
  }

  const renderRankings = () => {
    if (!usesTable) {
      return (
        <EventRankingTiles
          metric={metric}
          rankings={placedRankings}
          guildId={guildId}
          eventId={eventId}
          canEdit={canEdit}
          canViewHistory={canViewHistory}
          currentMemberId={currentMemberId}
          onEditPoints={setEditingRankingId}
          isEditPending={isEditPending}
        />
      );
    }

    return (
      <Table className="w-full table-fixed border-b">
        <TanStackTableHeader
          table={table}
          className={FILTERED_TABLE_HEADER_CLASS}
          rowClassName="border-b-1! border-border hover:bg-transparent"
          getHeadClassName={(header) =>
            cn(
              "whitespace-nowrap align-middle",

              getColumnClassName(header.column.id),
            )
          }
        />
        <TanStackTableBody
          table={table}
          getRowClassName={(row) =>
            cn(
              "h-14 border-b border-border hover:bg-muted/40",
              row.original.memberId === currentMemberId && VIEWER_ROW_CLASS,
            )
          }
          getCellClassName={(cell) =>
            cn(
              "h-14 overflow-hidden p-0! align-middle",
              getColumnClassName(cell.column.id),
            )
          }
          getRowProps={(row) => ({
            id: `event-ranking-row-${row.original.id}`,
            "aria-current":
              row.original.memberId === currentMemberId || undefined,
          })}
          renderCellContent={(cell, content) => (
            <EventRankingLinkCell
              columnId={cell.column.id}
              ranking={cell.row.original}
              guildId={guildId}
              eventId={eventId}
            >
              {content}
            </EventRankingLinkCell>
          )}
        />
      </Table>
    );
  };

  return (
    <section className="@container/ranking w-full min-w-0 overflow-clip">
      {renderRankings()}
      {canEdit && editingRanking && (
        <EventRankingPointsDialog
          key={editingRanking.id}
          ranking={editingRanking}
          isPending={isEditPending}
          onClose={() => setEditingRankingId(null)}
          onEditPoints={editPoints}
        />
      )}
    </section>
  );
};
