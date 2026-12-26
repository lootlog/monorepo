import { statisticsTableSorting } from "@/components/common/statistics-sort";
import { RankingColumnHeader } from "./ranking-column-header";
import type { rankMembers, RankingSort } from "../utils/filter-ranked-members";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { useMediaQuery } from "usehooks-ts";
import { MemberIdentity } from "@/components/common/member-identity";
import { RankChangeIndicator } from "@/components/common/rank-change-indicator";
import { RankBadge } from "@/components/common/rank-badge";
import { StatsCountCell } from "@/components/common/stats-count-cell";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { StatsNpcCell } from "@/components/common/stats-npc-cell";
import {
  STATS_TABLE_COUNT_COLUMN_ID,
  STATS_TABLE_POSITION_COLUMN_ID,
  STATS_TABLE_MOVEMENT_COLUMN_ID,
  STATS_TABLE_TYPE_COLUMN_ID,
  StatsTable,
} from "@/components/common/stats-table";
import { npcTileData } from "@/components/tiles/npc-tile-data";
import type { KilledNpcType } from "@/constants/npc";
import { useIsViewer } from "@/hooks/auth/use-is-viewer";
import { coreTableFeatures } from "@/lib/tanstack-table-features";
import type {
  GuildTopNpcsResponseDtoTopNpcsItem,
  MemberKillsResponseDtoNpcsItem,
  NpcKillersResponseDtoKillersItem,
} from "@lootlog/client/main";
import { formatLevel } from "@lootlog/domain/profession";
import { memberStatsLink, npcStatsLink } from "../utils/stats-detail-links";
import { Link } from "@tanstack/react-router";
import { type ColumnDef, useTable } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import type { StatsSettings } from "../hooks/use-stats-settings";
import { NpcTypeLabel } from "@/components/common/npc-type-label";

type RankedMember =
  | ReturnType<typeof rankMembers>[number]
  | (NpcKillersResponseDtoKillersItem & { rank: number });

type RankedNpc =
  | GuildTopNpcsResponseDtoTopNpcsItem
  | MemberKillsResponseDtoNpcsItem;

type StatsRankingListProps = {
  guildId: string;
  settings: StatsSettings;
} & (
  | {
      kind: "members";
      entries: RankedMember[];
      ranking?: {
        types: KilledNpcType[];
        sort: RankingSort;
        onChange: (value: RankingSort) => void;
      };
    }
  | { kind: "monsters"; entries: RankedNpc[]; offset: number }
);

export function StatsRankingList(props: StatsRankingListProps) {
  const { guildId, settings } = props;
  const usesTable = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const { t } = useTranslation();
  const isViewer = useIsViewer();
  const ranking = props.kind === "members" ? props.ranking : undefined;
  const types = ranking?.types ?? [];
  const field = ranking?.sort.field ?? "total";

  const sortColumns: [RankingSort["field"], string][] = [
    ["total", STATS_TABLE_COUNT_COLUMN_ID],
    ...types.map((type): [KilledNpcType, string] => [
      type,
      `${STATS_TABLE_COUNT_COLUMN_ID}:${type}`,
    ]),
  ];

  const detailColumns = sortColumns.filter(([type]) => type !== field);

  const rows =
    props.kind === "members"
      ? props.entries.map((entry) => {
          const { member, rank } = entry;

          return {
            id: member.id,
            rank,
            movement: "movement" in entry ? entry.movement : undefined,
            link: memberStatsLink(
              guildId,
              member.id,
              settings,
              field === "total" ? undefined : field,
            ),
            name: member.name,
            viewer: isViewer(member.userId),
            title: (
              <MemberIdentity
                member={{ memberId: member.id }}
                fallback={{ name: member.name }}
                display="name"
                nameClassName="leading-tight whitespace-normal wrap-anywhere"
                className="min-h-6"
              />
            ),
            value:
              "totalParticipations" in entry
                ? entry.totalParticipations
                : entry.participationCount,
            counts:
              "participationsByType" in entry
                ? entry.participationsByType
                : undefined,
            type: undefined,
          };
        })
      : props.entries.map((npc, index) => {
          const level = t("kills.level", {
            level: formatLevel(
              npc.npcLvl,
              "npcProf" in npc ? npc.npcProf : undefined,
            ),
          });

          return {
            id: npc.npcId,
            rank: props.offset + index + 1,
            movement: undefined,
            link: npcStatsLink(guildId, npc.npcId, settings.period),
            name: npc.npcName,
            viewer: false,
            title: (
              <StatsNpcCell
                npc={npcTileData(npc)}
                passive={!usesTable}
                name={npc.npcName}
                subtitle={
                  usesTable
                    ? level
                    : `${t(`npcType.${npc.npcType}`)} · ${level}`
                }
              />
            ),
            value: "uniqueKills" in npc ? npc.uniqueKills : npc.totalKills,
            counts: undefined,
            type: npc.npcType,
          };
        });

  type RankingColumn = ColumnDef<
    typeof coreTableFeatures,
    (typeof rows)[number]
  >;

  const columns: RankingColumn[] = [
    {
      id: STATS_TABLE_POSITION_COLUMN_ID,
      header: () => t("kills.memberRanking.position"),
      cell: ({ row: { original: entry } }) => (
        <>
          <Link
            {...entry.link}
            aria-label={t("kills.fullRanking.details", { name: entry.name })}
            className="absolute inset-0 focus-ring-inset"
          />
          <RankBadge rank={entry.rank} />
        </>
      ),
    },
    ...(rows.some((entry) => entry.movement !== undefined)
      ? [
          {
            id: STATS_TABLE_MOVEMENT_COLUMN_ID,
            header: t("common.leaderboard.movement"),
            cell: ({ row: { original: entry } }) =>
              entry.movement !== undefined && (
                <RankChangeIndicator places={entry.movement} />
              ),
          } satisfies RankingColumn,
        ]
      : []),
    {
      id: "identity",
      header: () =>
        props.kind === "members"
          ? t("kills.memberRanking.member")
          : t("kills.npcsList.npc"),
      cell: ({ row }) => row.original.title,
    },
    ...types.map((type): RankingColumn => ({
      id: `${STATS_TABLE_COUNT_COLUMN_ID}:${type}`,
      sortDescFirst: true,
      header: RankingColumnHeader,
      cell: ({ row }) => (
        <StatsCountCell
          value={row.original.counts?.[type] ?? 0}
          emphasized={field === type}
        />
      ),
    })),
    ...(props.kind === "monsters"
      ? [
          {
            id: STATS_TABLE_TYPE_COLUMN_ID,
            header: () => t("kills.npcsList.type"),
            cell: ({ row }) =>
              row.original.type && <NpcTypeLabel type={row.original.type} />,
          } satisfies RankingColumn,
        ]
      : []),
    {
      id: STATS_TABLE_COUNT_COLUMN_ID,
      sortDescFirst: true,
      header: ranking ? RankingColumnHeader : t("kills.npcKillers.killCount"),
      cell: ({ row }) => (
        <StatsCountCell
          value={row.original.value}
          emphasized={field === "total"}
        />
      ),
    },
  ];

  const table = useTable({
    features: coreTableFeatures,
    data: rows,
    manualSorting: true,
    ...(ranking
      ? statisticsTableSorting(ranking.sort, sortColumns, ranking.onChange)
      : undefined),
    columns,
    getRowId: (entry) => String(entry.id),
  });

  if (usesTable)
    return (
      <StatsTable
        table={table}
        className="border-b border-sidebar-border [&_tbody_tr]:relative [&_tbody_tr]:border-sidebar-border"
        rowHeaderColumnId="identity"
        isViewerRow={(entry) => entry.viewer}
      />
    );

  return (
    <ul>
      {rows.map((entry) => (
        <StatsLeaderboardRow
          key={entry.id}
          rank={entry.rank}
          movement={entry.movement}
          title={entry.title}
          value={field === "total" ? entry.value : (entry.counts?.[field] ?? 0)}
          isViewer={entry.viewer}
          link={entry.link}
          fullList
          detail={
            types.length
              ? {
                  label: t("kills.fullRanking.breakdown", { name: entry.name }),
                  content: (
                    <dl className="grid gap-x-8 gap-y-2 pb-4 pl-12 pr-11 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      {detailColumns.map(([type]) => (
                        <div
                          key={type}
                          className="flex items-center justify-between gap-2"
                        >
                          <dt className="text-muted-foreground">
                            {type === "total" ? (
                              t("kills.memberRanking.totalKills")
                            ) : (
                              <NpcTypeLabel type={type} />
                            )}
                          </dt>
                          <dd>
                            <StatsCountCell
                              value={
                                type === "total"
                                  ? entry.value
                                  : (entry.counts?.[type] ?? 0)
                              }
                            />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ),
                }
              : undefined
          }
        />
      ))}
    </ul>
  );
}
