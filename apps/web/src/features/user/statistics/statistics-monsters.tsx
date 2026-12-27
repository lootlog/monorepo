import {
  sortStatisticsRows,
  statisticsTableSorting,
} from "@/components/common/statistics-sort";
import { npcTileData } from "@/components/tiles/npc-tile-data";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { upperFirst } from "es-toolkit";
import { type ColumnDef, useTable } from "@tanstack/react-table";
import type { UserKillAnalyticsResponseDto } from "@lootlog/client/main";
import { SearchX, Skull } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useMediaQuery } from "usehooks-ts";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { RankBadge } from "@/components/common/rank-badge";
import { ResultsSurface } from "@/components/common/results-surface";
import { StatsCountCell } from "@/components/common/stats-count-cell";
import { StatsNpcCell } from "@/components/common/stats-npc-cell";
import {
  STATS_TABLE_COUNT_COLUMN_ID,
  STATS_TABLE_POSITION_COLUMN_ID,
  StatsTable,
} from "@/components/common/stats-table";
import { coreTableFeatures } from "@/lib/tanstack-table-features";
import type { StatisticsTabProps } from "./statistics-content";
import { StatisticsDelta } from "./statistics-delta";
import { useStatisticsLootStats } from "./use-statistics-loot-stats";
import { useStatisticsSort } from "./use-statistics-sort";
import { statisticsMatcher } from "./statistics-query";
import { StatisticsSortableHeader } from "./statistics-sortable-header";
import type {
  StatisticsSortColumn,
  StatisticsSortValue,
} from "./statistics-sort";
import { StatsLeaderboardNpcMedia } from "@/components/common/stats-leaderboard-npc-media";
import { StatisticsNpcDetails } from "./statistics-npc-details";

type Npc = UserKillAnalyticsResponseDto["npcs"][number];

const SORT_COLUMNS: readonly StatisticsSortColumn[] = [
  ["kills", STATS_TABLE_COUNT_COLUMN_ID],
  ["change", `${STATS_TABLE_COUNT_COLUMN_ID}:change`],
  ["legends", `${STATS_TABLE_COUNT_COLUMN_ID}:legends`],
  ["caught", `${STATS_TABLE_COUNT_COLUMN_ID}:caught`],
];

export function StatisticsMonsters({
  data,
  search,
  canCompare,
}: StatisticsTabProps) {
  const { t } = useTranslation();
  const matches = statisticsMatcher(search.q);
  const navigate = useNavigate({ from: "/@me/statistics" });
  const usesTable = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const { npcs } = data;
  const lootStats = useStatisticsLootStats(search);

  const dropsByMonster = new Map(
    lootStats.data?.monsters.map((monster) => [
      `${monster.world}:${monster.npc.name}`,
      monster,
    ]),
  );

  const drops = (npc: Npc) => dropsByMonster.get(`${npc.world}:${npc.npcName}`);

  const dropCell = (npc: Npc, field: "legends" | "caught") =>
    lootStats.data ? (
      <StatsCountCell value={drops(npc)?.[field] ?? 0} />
    ) : (
      <span className="block text-right text-muted-foreground">—</span>
    );

  const { sort, onSortChange } = useStatisticsSort("monsters", search);

  const sortValue = {
    kills: (npc: Npc) => npc.totalKills,
    change: (npc: Npc) => (canCompare ? npc.deltaKills : 0),
    legends: (npc: Npc) => drops(npc)?.legends ?? 0,
    caught: (npc: Npc) => drops(npc)?.caught ?? 0,
  } satisfies Record<StatisticsSortValue["field"], (npc: Npc) => number>;

  const sorted = sortStatisticsRows(
    npcs.filter((npc) => matches(npc.npcName)),
    sortValue[sort.field],
    sort.asc,
  );

  const columns: ColumnDef<typeof coreTableFeatures, Npc>[] = [
    {
      id: STATS_TABLE_POSITION_COLUMN_ID,
      enableSorting: false,
      header: () => t("kills.memberRanking.position"),
      cell: ({ row }) => <RankBadge rank={row.index + 1} />,
    },
    {
      id: "npc",
      enableSorting: false,
      header: () => t("statistics.npc"),
      cell: ({ row: { original: npc } }) => (
        <StatsNpcCell
          npc={npcTileData(npc)}
          name={npc.npcName}
          subtitle={<StatisticsNpcDetails npc={npc} />}
        />
      ),
    },
    {
      id: "world",
      enableSorting: false,
      header: () => t("statistics.world"),
      cell: ({ row: { original: npc } }) => upperFirst(npc.world),
    },
    {
      id: STATS_TABLE_COUNT_COLUMN_ID,
      header: ({ column }) => (
        <StatisticsSortableHeader
          column={column}
          label={t("statistics.kills")}
        />
      ),
      cell: ({ row: { original: npc } }) => (
        <StatsCountCell value={npc.totalKills} emphasized />
      ),
    },
    {
      id: `${STATS_TABLE_COUNT_COLUMN_ID}:change`,
      header: ({ column }) => (
        <StatisticsSortableHeader
          column={column}
          label={t("statistics.change")}
        />
      ),
      cell: ({ row: { original: npc } }) => (
        <StatisticsDelta
          className="justify-end"
          delta={canCompare ? npc.deltaKills : null}
          percent={npc.deltaPercent}
        />
      ),
    },
    {
      id: `${STATS_TABLE_COUNT_COLUMN_ID}:legends`,
      header: ({ column }) => (
        <StatisticsSortableHeader
          column={column}
          label={t("statistics.sort.fields.monsters.legends")}
        />
      ),
      cell: ({ row: { original: npc } }) => dropCell(npc, "legends"),
    },
    {
      id: `${STATS_TABLE_COUNT_COLUMN_ID}:caught`,
      header: ({ column }) => (
        <StatisticsSortableHeader
          column={column}
          label={t("statistics.legendsTable.caught")}
        />
      ),
      cell: ({ row: { original: npc } }) => dropCell(npc, "caught"),
    },
  ];

  const table = useTable({
    features: coreTableFeatures,
    data: sorted,
    columns,
    ...statisticsTableSorting(sort, SORT_COLUMNS, onSortChange),
    manualSorting: true,
    getRowId: (npc) => `${npc.world}:${npc.npcId}`,
  });

  const isFiltered = Boolean(search.q?.trim()) || search.npcType !== undefined;

  if (!sorted.length)
    return (
      <div className="p-3">
        {isFiltered ? (
          <EmptyState
            fill
            scene="search"
            icon={SearchX}
            title={t("statistics.noMatchingMonsters")}
            description={t("statistics.noMatchingMonstersDescription")}
            action={
              <ClearFiltersButton
                onClear={() =>
                  void navigate({
                    search: (current) => ({
                      ...current,
                      q: undefined,
                      npcType: undefined,
                    }),
                  })
                }
              />
            }
          />
        ) : (
          <EmptyState
            fill
            scene="hunt"
            icon={Skull}
            title={t("statistics.noData")}
          />
        )}
      </div>
    );

  return (
    <ResultsSurface>
      {usesTable ? (
        <StatsTable
          table={table}
          rowHeaderColumnId="npc"
          className="border-b"
        />
      ) : (
        <ul>
          {sorted.map((npc, index) => {
            const drop = drops(npc);

            return (
              <StatsLeaderboardRow
                key={`${npc.world}:${npc.npcId}`}
                fullList
                rank={index + 1}
                media={
                  npc.npcIcon && (
                    <StatsLeaderboardNpcMedia npc={npcTileData(npc)} />
                  )
                }
                title={npc.npcName}
                subtitle={
                  <>
                    <span className="block">
                      <StatisticsNpcDetails npc={npc} showWorld />
                    </span>
                    {drop?.legends
                      ? t("statistics.monsterLegends", {
                          legends: drop.legends,
                          caught: drop.caught,
                        })
                      : null}
                  </>
                }
                value={npc.totalKills}
                valueDetail={
                  canCompare && (
                    <StatisticsDelta
                      delta={npc.deltaKills}
                      percent={npc.deltaPercent}
                    />
                  )
                }
              />
            );
          })}
        </ul>
      )}
    </ResultsSurface>
  );
}
