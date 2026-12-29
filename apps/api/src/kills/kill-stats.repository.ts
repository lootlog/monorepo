import { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { Capability } from "@lootlog/schema/permissions";
import type { GuildRole } from "#src/members/member-access-query";
import { adapterOperation } from "@lootlog/instrumentation/operation";
import { readNpcKillPage, type NpcKillPageAfter } from "./npc-kill-page.js";
import {
  and,
  desc,
  sql,
  eq,
  exists,
  lt,
  gte,
  ilike,
  inArray,
  lte,
  ne,
  notInArray,
  or,
  type SQLWrapper,
} from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  guildKillBucketTable,
  guildKillDayTable,
  memberKillBucketTable,
  memberKillTotalTable,
  guildKillTotalTable,
} from "#src/database/drizzle/kill-statistics.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { killPeriodCondition, npcFields } from "./kill-source.js";
import {
  createKillHeatmap,
  statsLocalTime,
  type KillTimelineUnit,
} from "./kill-stats-period.js";
import { containsPattern } from "#src/shared/sql-like";

type NpcType = (typeof memberKillBucketTable.npcType.enumValues)[number];

const groupSum = (value: SQLWrapper) =>
  sql<number>`sum(${value})`.mapWith(Number);

type KillNpcFilter = {
  readonly world?: string;
  readonly npcTypes?: readonly NpcType[];
  readonly npcType?: NpcType;
  readonly npcLevelMin?: number;
  readonly npcLevelMax?: number;
  readonly search?: string;
};

type KillStatsFilter = {
  readonly npc?: KillNpcFilter;
  readonly guildId?: string;
  readonly memberId?: number;
  readonly npcId?: number;
  readonly periodStart?: Date;
  readonly roles?: readonly GuildRole[];
};

type NpcColumns = {
  readonly world: SQLWrapper;
  readonly npcType: SQLWrapper;
  readonly npcLvl: SQLWrapper;
  readonly npcName: SQLWrapper;
};

export const npcConditions = (
  columns: NpcColumns,
  { world, npcType, npcTypes, npcLevelMin, npcLevelMax, search }: KillNpcFilter,
) => [
  world ? eq(columns.world, world) : undefined,
  npcType ? eq(columns.npcType, npcType) : undefined,
  npcTypes ? inArray(columns.npcType, [...npcTypes]) : undefined,
  npcLevelMin !== undefined && npcLevelMin > 0
    ? gte(columns.npcLvl, npcLevelMin)
    : undefined,
  npcLevelMax !== undefined && npcLevelMax > 0
    ? lte(columns.npcLvl, npcLevelMax)
    : undefined,
  search ? ilike(columns.npcName, containsPattern(search)) : undefined,
];

const roleCondition = (columns: NpcColumns, roles?: readonly GuildRole[]) => {
  if (!roles) return undefined;

  if (!roles.length) return inArray(columns.npcType, []);

  return or(
    ...roles.map(({ permissions, lvlRangeFrom, lvlRangeTo }) =>
      and(
        gte(columns.npcLvl, Number(lvlRangeFrom ?? 0)),
        lte(columns.npcLvl, Number(lvlRangeTo ?? 500)),
        permissions.includes(Capability.LOOTLOG_LOOTS_TITANS_READ)
          ? undefined
          : ne(columns.npcType, NpcTypeEnum.TITAN),
        permissions.includes(Capability.LOOTLOG_LOOTS_HEROES_READ)
          ? undefined
          : notInArray(columns.npcType, [
              NpcTypeEnum.HERO,
              NpcTypeEnum.EVENT_HERO,
            ]),
      ),
    ),
  );
};

export const buildKillStatsCondition = (
  columns: NpcColumns & {
    readonly guildId: SQLWrapper;
    readonly memberId?: SQLWrapper;
    readonly periodStart?: SQLWrapper;
    readonly npcId?: SQLWrapper;
  },
  filter: KillStatsFilter,
) =>
  and(
    filter.guildId !== undefined
      ? eq(columns.guildId, filter.guildId)
      : undefined,
    filter.memberId !== undefined && columns.memberId
      ? eq(columns.memberId, filter.memberId)
      : undefined,
    filter.npcId !== undefined && columns.npcId
      ? eq(columns.npcId, filter.npcId)
      : undefined,
    killPeriodCondition(columns, filter.periodStart),
    ...npcConditions(columns, filter.npc ?? {}),
    roleCondition(columns, filter.roles),
  );

const memberFields = {
  id: memberTable.id,
  name: memberTable.name,
  avatar: memberTable.avatar,
  userId: memberTable.userId,
};

const warsawTime = statsLocalTime(guildKillBucketTable.periodStart);

const memberSource = (filter: KillStatsFilter) =>
  filter.periodStart ? memberKillBucketTable : memberKillTotalTable;

const guildSource = (filter: KillStatsFilter) =>
  filter.periodStart ? guildKillBucketTable : guildKillTotalTable;

export const makeKillStatsPersistence = (
  database: typeof ApiDatabase.Service,
) => {
  const protect = adapterOperation("kills.drizzle");

  const findMember = (guildId: string, memberId: number) =>
    protect(
      "kills.stats.member",
      database
        .select(memberFields)
        .from(memberTable)
        .where(
          and(eq(memberTable.id, memberId), eq(memberTable.guildId, guildId)),
        )
        .limit(1)
        .pipe(Effect.map((rows) => rows[0] ?? null)),
    );

  const findMemberNpcPage = (
    filter: KillStatsFilter,
    limit: number,
    after?: NpcKillPageAfter,
  ) => {
    const source = memberSource(filter);

    return protect(
      "kills.stats.member-page",
      readNpcKillPage(
        database,
        source,
        buildKillStatsCondition(source, filter),
        { limit: limit + 1, after, includeOverview: true },
      ),
    );
  };

  const topGuildNpcs = (filter: KillStatsFilter, limit: number) => {
    const source = guildSource(filter);

    const condition = buildKillStatsCondition(source, filter);
    const uniqueKills = groupSum(source.kills);

    const leaders = database
      .select({
        npcId: source.npcId,
        uniqueKills: uniqueKills.as("uniqueKills"),
      })
      .from(source)
      .where(condition)
      .groupBy(source.npcId)
      .orderBy(desc(uniqueKills), source.npcId)
      .limit(limit)
      .as("leaders");

    const ranked = database
      .selectDistinctOn([source.npcId], {
        ...npcFields(source),
        uniqueKills: leaders.uniqueKills,
      })
      .from(source)
      .innerJoin(leaders, eq(leaders.npcId, source.npcId))
      .where(condition)
      .orderBy(source.npcId, desc(source.npcLvl), desc(source.lastKilledAt))
      .as("ranked");

    return protect(
      "kills.stats.top-npcs",
      database
        .select()
        .from(ranked)
        .orderBy(desc(ranked.uniqueKills), ranked.npcId),
    );
  };

  const guildNpcSummary = (filter: KillStatsFilter & { npcId: number }) => {
    const source = guildSource(filter);

    return protect(
      "kills.stats.npc-summary",
      database
        .select({
          ...npcFields(source),
          uniqueGuildKills: sql<number>`sum(${source.kills}) over ()`.mapWith(
            Number,
          ),
        })
        .from(source)
        .where(buildKillStatsCondition(source, filter))
        .orderBy(desc(source.npcLvl), desc(source.lastKilledAt))
        .limit(1)
        .pipe(Effect.map(([summary]) => summary)),
    );
  };

  const topNpcKillers = (filter: KillStatsFilter, limit: number) => {
    const source = memberSource(filter);
    const participationCount = groupSum(source.kills);

    return protect(
      "kills.stats.npc-killers",
      database
        .select({
          member: memberFields,
          participationCount,
          totalMemberParticipations:
            sql<number>`sum(sum(${source.kills})) over ()`.mapWith(Number),
        })
        .from(source)
        .innerJoin(
          memberTable,
          and(
            eq(memberTable.id, source.memberId),
            eq(memberTable.guildId, source.guildId),
          ),
        )
        .where(buildKillStatsCondition(source, filter))
        .groupBy(source.memberId, memberTable.id)
        .orderBy(desc(participationCount), source.memberId)
        .limit(limit),
    );
  };

  const findMemberNpcMetadata = (filter: KillStatsFilter) => {
    const source = memberSource(filter);

    return protect(
      "kills.stats.npc-metadata",
      database
        .select(npcFields(source))
        .from(source)
        .innerJoin(
          memberTable,
          and(
            eq(memberTable.id, source.memberId),
            eq(memberTable.guildId, source.guildId),
          ),
        )
        .where(buildKillStatsCondition(source, filter))
        .orderBy(desc(source.npcLvl), desc(source.lastKilledAt))
        .limit(1)
        .pipe(Effect.map((rows) => rows[0] ?? null)),
    );
  };

  const groupMemberStats = (filter: KillStatsFilter, periodEnd?: Date) => {
    const source = memberSource(filter);

    const history = memberKillBucketTable;

    const covered =
      periodEnd && filter.periodStart
        ? exists(
            database
              .select({ memberId: history.memberId })
              .from(history)
              .innerJoin(
                memberTable,
                and(
                  eq(memberTable.id, history.memberId),
                  eq(memberTable.guildId, history.guildId),
                ),
              )
              .where(
                and(
                  buildKillStatsCondition(history, {
                    ...filter,
                    periodStart: undefined,
                  }),
                  lte(history.periodStart, filter.periodStart),
                ),
              ),
          )
        : undefined;

    const grouped = database
      .select({
        guildId: source.guildId,
        memberId: source.memberId,
        npcType: source.npcType,
        memberKills: groupSum(source.kills).as("memberKills"),
      })
      .from(source)
      .where(
        and(
          buildKillStatsCondition(source, filter),
          periodEnd ? lt(history.periodStart, periodEnd) : undefined,
          covered,
        ),
      )
      .groupBy(source.guildId, source.memberId, source.npcType)
      .as("grouped");

    return protect(
      "kills.stats.member-groups",
      database
        .select({
          member: memberFields,
          npcType: grouped.npcType,
          memberKills: grouped.memberKills,
        })
        .from(grouped)
        .innerJoin(
          memberTable,
          and(
            eq(memberTable.id, grouped.memberId),
            eq(memberTable.guildId, grouped.guildId),
          ),
        ),
    );
  };

  const groupGuildSummaries = (filter: KillStatsFilter) => {
    const source = guildSource(filter);

    return protect(
      "kills.stats.guild-groups",
      database
        .select({
          npcType: source.npcType,
          uniqueKills: groupSum(source.kills),
        })
        .from(source)
        .where(buildKillStatsCondition(source, filter))
        .groupBy(source.npcType),
    );
  };

  const guildKillCharts = (filter: KillStatsFilter, unit: KillTimelineUnit) =>
    protect(
      "kills.stats.guild-charts",
      Effect.gen(function* () {
        const timeline = new Map<string, Record<string, number>>();

        const addKills = ({
          date,
          npcType,
          kills,
        }: {
          date: string;
          npcType: string;
          kills: number;
        }) => {
          const counts = timeline.get(date) ?? {};
          counts[npcType] = (counts[npcType] ?? 0) + kills;
          timeline.set(date, counts);
        };

        const { cells, add: addHour } = createKillHeatmap();

        if (filter.periodStart) {
          const { periodStart, kills, npcType } = guildKillBucketTable;

          const rows = yield* database
            .select({
              date:
                unit === "hour"
                  ? sql<string>`to_char(${periodStart} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`
                  : sql<string>`to_char(${warsawTime}, 'YYYY-MM-DD')`,
              weekday: sql<number>`extract(isodow from ${warsawTime})::int`,
              hour: sql<number>`extract(hour from ${warsawTime})::int`,
              npcType,
              kills: groupSum(kills),
            })
            .from(guildKillBucketTable)
            .where(buildKillStatsCondition(guildKillBucketTable, filter))
            .groupBy(periodStart, npcType)
            .orderBy(periodStart);

          for (const row of rows) {
            addKills(row);
            addHour(row.weekday, row.hour, row.kills);
          }
        } else {
          const { day, kills, hours, npcType } = guildKillDayTable;

          const sums = Array.from({ length: 24 }, (_, hour) =>
            groupSum(sql`${hours}[${hour + 1}]`),
          );

          const rows = yield* database
            .select({
              date: day,
              weekday: sql<number>`extract(isodow from ${day})::int`,
              npcType,
              kills: groupSum(kills),
              hours: sql<
                number[]
              >`json_build_array(${sql.join(sums, sql`, `)})`,
            })
            .from(guildKillDayTable)
            .where(buildKillStatsCondition(guildKillDayTable, filter))
            .groupBy(day, npcType)
            .orderBy(day);

          for (const row of rows) {
            addKills(row);
            row.hours.forEach((value, hour) =>
              addHour(row.weekday, hour, value),
            );
          }
        }

        return {
          timeline,
          hourlyWeekday: cells.filter((cell) => cell.kills > 0),
        };
      }),
    );

  return {
    guildKillCharts,
    topGuildNpcs,
    topNpcKillers,
    guildNpcSummary,
    findMemberNpcMetadata,
    findMember,
    findMemberNpcPage,
    groupMemberStats,
    groupGuildSummaries,
  } as const;
};

export type KillStatsPersistence = ReturnType<typeof makeKillStatsPersistence>;
