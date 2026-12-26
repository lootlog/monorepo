import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { useMediaQuery } from "usehooks-ts";
import { MemberIdentity } from "@/components/common/member-identity";
import { RankBadge } from "@/components/common/rank-badge";
import { StatsCountCell } from "@/components/common/stats-count-cell";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { StatsNpcCell } from "@/components/common/stats-npc-cell";
import {
  STATS_TABLE_COUNT_COLUMN_ID,
  STATS_TABLE_POSITION_COLUMN_ID,
  STATS_TABLE_TYPE_COLUMN_ID,
  StatsTable,
} from "@/components/common/stats-table";
import { npcTileData } from "@/components/tiles/npc-tile-data";
import type { KilledNpcType } from "@/constants/npc";
import { useIsViewer } from "@/hooks/auth/use-is-viewer";
import { coreTableFeatures } from "@/lib/tanstack-table-features";
import type {
  GuildKillStatsResponseDtoMemberRankingItem,
  GuildTopNpcsResponseDtoTopNpcsItem,
  MemberKillsResponseDtoNpcsItem,
  NpcKillersResponseDtoKillersItem,
} from "@lootlog/client/main";
import { formatLevel } from "@lootlog/domain/profession";
import { Link, type LinkProps } from "@tanstack/react-router";
import { type ColumnDef, useTable } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import type { StatsSettings } from "../hooks/use-stats-settings";
import { StatsNpcType } from "./stats-npc-type";

type RankedMember = (
  | GuildKillStatsResponseDtoMemberRankingItem
  | NpcKillersResponseDtoKillersItem
) & { rank: number };

type RankedNpc =
  | GuildTopNpcsResponseDtoTopNpcsItem
  | MemberKillsResponseDtoNpcsItem;

type StatsRankingListProps = {
  guildId: string;
  settings: StatsSettings;
} & (
  | { kind: "members"; entries: RankedMember[]; types?: KilledNpcType[] }
  | { kind: "monsters"; entries: RankedNpc[]; offset: number }
);

export function StatsRankingList(props: StatsRankingListProps) {
  const { guildId, settings } = props;
  const usesTable = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const { t } = useTranslation();
  const isViewer = useIsViewer();
  const types = props.kind === "members" ? (props.types ?? []) : [];
  const period = settings.period === "all" ? undefined : settings.period;

  const rows =
    props.kind === "members"
      ? props.entries.map((entry) => {
          const { member, rank } = entry;

          const link: LinkProps = {
            to: "/$guildId/stats/members/$memberId",
            params: { guildId, memberId: String(member.id) },
            search: {
              period,
              minLvl: settings.minLvl || undefined,
              maxLvl: settings.maxLvl || undefined,
            },
          };

          return {
            id: member.id,
            rank,
            link,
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
          const link: LinkProps = {
            to: "/$guildId/stats/npcs/$npcId",
            params: { guildId, npcId: String(npc.npcId) },
            search: { period },
          };

          const level = t("kills.level", {
            level: formatLevel(
              npc.npcLvl,
              "npcProf" in npc ? npc.npcProf : undefined,
            ),
          });

          return {
            id: npc.npcId,
            rank: props.offset + index + 1,
            link,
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
      header: () => <StatsNpcType type={type} />,
      cell: ({ row }) => (
        <StatsCountCell value={row.original.counts?.[type] ?? 0} />
      ),
    })),
    ...(props.kind === "monsters"
      ? [
          {
            id: STATS_TABLE_TYPE_COLUMN_ID,
            header: () => t("kills.npcsList.type"),
            cell: ({ row }) =>
              row.original.type && <StatsNpcType type={row.original.type} />,
          } satisfies RankingColumn,
        ]
      : []),
    {
      id: STATS_TABLE_COUNT_COLUMN_ID,
      header: () =>
        types.length
          ? t("kills.memberRanking.totalKills")
          : t("kills.npcKillers.killCount"),
      cell: ({ row }) => (
        <StatsCountCell value={row.original.value} emphasized />
      ),
    },
  ];

  const table = useTable({
    features: coreTableFeatures,
    data: rows,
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
          title={entry.title}
          value={entry.value}
          isViewer={entry.viewer}
          link={entry.link}
          fullList
          detail={
            types.length
              ? {
                  label: t("kills.fullRanking.breakdown", { name: entry.name }),
                  content: (
                    <dl className="grid gap-x-8 gap-y-2 pb-4 pl-12 pr-11 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      {types.map((type) => (
                        <div
                          key={type}
                          className="flex items-center justify-between gap-2"
                        >
                          <dt className="text-muted-foreground">
                            <StatsNpcType type={type} />
                          </dt>
                          <dd>
                            <StatsCountCell value={entry.counts?.[type] ?? 0} />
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
