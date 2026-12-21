import { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { Capability } from "@lootlog/schema/permissions";
import type { GuildRole } from "#src/members/member-access-query";
import {
  type OperationError,
  adapterOperation,
} from "@lootlog/instrumentation/operation";
import { readNpcKillPage, type NpcKillPageAfter } from "./npc-kill-page.js";
import {
  and,
  desc,
  sql,
  eq,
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
  type memberKillBucketTable,
} from "#src/database/drizzle/kill-statistics.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { guildKillSource, memberKillSource, npcFields } from "./kill-source.js";
import { statsLocalTime, type KillTimelineUnit } from "./kill-stats-period.js";
import { containsPattern } from "#src/shared/sql-like";

type NpcType = (typeof memberKillBucketTable.npcType.enumValues)[number];

const groupSum = (value: SQLWrapper) =>
  sql<number>`sum(${value})`.mapWith(Number);

export type KillNpcFilter = {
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
    ...npcConditions(columns, filter.npc ?? {}),
    roleCondition(columns, filter.roles),
  );

const memberFields = {
  id: memberTable.id,
  name: memberTable.name,
  avatar: memberTable.avatar,
  userId: memberTable.userId,
};

const guildBucketCondition = (filter: KillStatsFilter) =>
  and(
    buildKillStatsCondition(guildKillBucketTable, filter),
    filter.periodStart
      ? gte(guildKillBucketTable.periodStart, filter.periodStart)
      : undefined,
  );

const warsawTime = statsLocalTime(guildKillBucketTable.periodStart);

const memberSource = (filter: KillStatsFilter) =>
  memberKillSource(filter.periodStart);

const guildSource = (filter: KillStatsFilter) =>
  guildKillSource(filter.periodStart);

type Member = typeof memberTable.$inferSelect;

type MemberSummary = Pick<Member, "id" | "name" | "avatar" | "userId">;

export const makeKillStatsPersistence = (
  database: typeof ApiDatabase.Service,
) => {
  const protect = adapterOperation("kills.drizzle");

  const findMembers = (
    memberIds: ReadonlyArray<number>,
  ): Effect.Effect<ReadonlyArray<MemberSummary>, OperationError> =>
    memberIds.length === 0
      ? Effect.succeed([])
      : protect(
          "kills.stats.members",
          database
            .select(memberFields)
            .from(memberTable)
            .where(inArray(memberTable.id, [...memberIds])),
        );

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

    const ranked = database
      .selectDistinctOn([source.npcId], {
        ...npcFields(source),
        uniqueKills:
          sql<number>`sum(${source.kills}) over (partition by ${source.npcId})`
            .mapWith(Number)
            .as("uniqueKills"),
      })
      .from(source)
      .where(buildKillStatsCondition(source, filter))
      .orderBy(source.npcId, desc(source.npcLvl), desc(source.lastKilledAt))
      .as("ranked");

    return protect(
      "kills.stats.top-npcs",
      database
        .select()
        .from(ranked)
        .orderBy(desc(ranked.uniqueKills), ranked.npcId)
        .limit(limit),
    );
  };

  const topMembersByType = (filter: KillStatsFilter, limit: number) => {
    const source = memberSource(filter);

    const grouped = database
      .select({
        npcType: source.npcType,
        memberId: source.memberId,
        memberName: memberTable.name,
        memberAvatar: memberTable.avatar,
        memberUserId: memberTable.userId,
        totalParticipations: groupSum(source.kills).as("totalParticipations"),
        rank: sql<number>`row_number() over (partition by ${source.npcType} order by sum(${source.kills}) desc, ${source.memberId})`.as(
          "rank",
        ),
      })
      .from(source)
      .innerJoin(memberTable, eq(memberTable.id, source.memberId))
      .where(buildKillStatsCondition(source, filter))
      .groupBy(source.npcType, source.memberId, memberTable.id)
      .as("ranked");

    return protect(
      "kills.stats.top-members",
      database
        .select()
        .from(grouped)
        .where(lte(grouped.rank, limit))
        .orderBy(grouped.npcType, grouped.rank),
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
        .innerJoin(memberTable, eq(memberTable.id, source.memberId))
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
        .innerJoin(memberTable, eq(memberTable.id, source.memberId))
        .where(buildKillStatsCondition(source, filter))
        .orderBy(desc(source.npcLvl), desc(source.lastKilledAt))
        .limit(1)
        .pipe(Effect.map((rows) => rows[0] ?? null)),
    );
  };

  const groupMemberStats = (filter: KillStatsFilter) => {
    const source = memberSource(filter);

    return protect(
      "kills.stats.member-groups",
      database
        .select({
          memberId: source.memberId,
          npcType: source.npcType,
          memberKills: groupSum(source.kills),
        })
        .from(source)
        .where(buildKillStatsCondition(source, filter))
        .groupBy(source.memberId, source.npcType),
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

  const guildKillTimeline = (
    filter: KillStatsFilter,
    unit: KillTimelineUnit,
  ) => {
    if (!filter.periodStart && unit === "day") {
      const day = sql<string>`to_char(${guildKillDayTable.day}, 'YYYY-MM-DD')`;

      return protect(
        "kills.stats.guild-timeline",
        database
          .select({
            date: day,
            kills: groupSum(guildKillDayTable.kills),
          })
          .from(guildKillDayTable)
          .where(buildKillStatsCondition(guildKillDayTable, filter))
          .groupBy(day)
          .orderBy(day),
      );
    }

    const date =
      unit === "hour"
        ? sql<string>`to_char(${guildKillBucketTable.periodStart} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`
        : sql<string>`to_char(${warsawTime}, 'YYYY-MM-DD')`;

    return protect(
      "kills.stats.guild-timeline",
      database
        .select({
          date,
          kills: groupSum(guildKillBucketTable.kills),
        })
        .from(guildKillBucketTable)
        .where(guildBucketCondition(filter))
        .groupBy(date)
        .orderBy(date),
    );
  };

  const guildKillHourlyWeekday = (filter: KillStatsFilter) => {
    if (!filter.periodStart) {
      const weekday = sql<number>`extract(isodow from ${guildKillDayTable.day})::int`;
      const hour = sql<number>`(hours.slot - 1)::int`;

      return protect(
        "kills.stats.guild-hourly-weekday",
        database
          .select({
            weekday,
            hour,
            kills: groupSum(sql`hours.kills`),
          })
          .from(guildKillDayTable)
          .innerJoinLateral(
            sql`unnest(${guildKillDayTable.hours}) with ordinality as hours(kills, slot)`,
            sql`true`,
          )
          .where(
            and(
              buildKillStatsCondition(guildKillDayTable, filter),
              sql`hours.kills > 0`,
            ),
          )
          .groupBy(weekday, hour)
          .orderBy(weekday, hour),
      );
    }

    const weekday = sql<number>`extract(isodow from ${warsawTime})::int`;
    const hour = sql<number>`extract(hour from ${warsawTime})::int`;

    return protect(
      "kills.stats.guild-hourly-weekday",
      database
        .select({
          weekday,
          hour,
          kills: groupSum(guildKillBucketTable.kills),
        })
        .from(guildKillBucketTable)
        .where(guildBucketCondition(filter))
        .groupBy(weekday, hour)
        .orderBy(weekday, hour),
    );
  };

  return {
    guildKillTimeline,
    guildKillHourlyWeekday,
    topGuildNpcs,
    topMembersByType,
    topNpcKillers,
    findMemberNpcMetadata,
    findMembers,
    findMember,
    findMemberNpcPage,
    groupMemberStats,
    groupGuildSummaries,
  } as const;
};

export type KillStatsPersistence = ReturnType<typeof makeKillStatsPersistence>;
