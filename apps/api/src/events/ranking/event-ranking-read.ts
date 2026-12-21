import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { IsoDateTime } from "@lootlog/schema/primitives";
import {
  memberDisplayRolesQuery,
  displayRolesByMember,
} from "#src/members/member-display-role";
import { roundEventDisplayValue } from "#src/events/round-event-display-value";
import {
  and,
  desc,
  eq,
  inArray,
  or,
  isNull,
  lte,
  gte,
  lt,
  sql,
} from "drizzle-orm";
import { Effect, Schema } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroKillTable,
  eventHeroNpcTable,
  eventKillPointTable,
  eventPointsEditHistoryTable,
  eventRankingTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { findMemberNames } from "#src/members/member-names";
import type { EventReadCache } from "#src/events/catalog/event-read-cache.service";
import { MemberSummary } from "#src/contracts/shared";

type RankingPeriod = { from?: string; to?: string };

const CachedEventRankingResponse = Schema.Array(
  Schema.Struct({
    id: Schema.String,
    eventId: Schema.String,
    memberId: Schema.Finite,
    heroNpcName: Schema.String,
    totalPoints: Schema.Finite,
    manualAdjustmentPoints: Schema.Finite,
    totalKills: Schema.Finite,
    totalTimeSeconds: Schema.Finite,
    avgAfkPercentage: Schema.Finite,
    pointsModified: Schema.Boolean,
    updatedAt: IsoDateTime,
    member: Schema.Struct({
      ...MemberSummary.fields,
      roles: Schema.Array(
        Schema.Struct({
          position: Schema.Finite,
          color: Schema.NullOr(Schema.Finite),
        }),
      ),
    }),
  }),
);

export const makeEventRankingRead = (
  database: typeof ApiDatabase.Service,
  cache: EventReadCache,
) => {
  const periodRanking = (
    guildId: string,
    eventId: string,
    period: RankingPeriod,
  ) => {
    const effectiveEnd = sql<Date>`least(${eventHeroKillTable.killedAt},${eventHeroKillTable.maxSpawnTimeAtKill})`;

    const points = sql<number>`sum(${eventKillPointTable.points})`.mapWith(
      Number,
    );

    return database
      .select({
        ranking: {
          id: eventRankingTable.id,
          eventId: eventRankingTable.eventId,
          memberId: eventRankingTable.memberId,
          heroNpcName: eventRankingTable.heroNpcName,
          totalPoints: points,
          manualAdjustmentPoints:
            sql<number>`sum(${eventKillPointTable.manualAdjustmentPoints})`.mapWith(
              Number,
            ),
          totalKills:
            sql<number>`count(*) filter (where ${eventHeroKillTable.outcome}='KILL')`.mapWith(
              Number,
            ),
          totalTimeSeconds:
            sql<number>`coalesce(sum(${eventKillPointTable.trackingDurationSeconds}),0)`.mapWith(
              Number,
            ),
          avgAfkPercentage:
            sql<number>`coalesce(avg(${eventKillPointTable.afkPercentage}) filter (where ${eventHeroKillTable.outcome}='KILL'),0)`.mapWith(
              Number,
            ),
          pointsModified: sql<boolean>`bool_or(${eventKillPointTable.manualAdjustmentPoints}<>0)`,
          updatedAt: eventRankingTable.updatedAt,
        },
        member: memberTable,
      })
      .from(eventRankingTable)
      .innerJoin(
        memberTable,
        and(
          eq(memberTable.id, eventRankingTable.memberId),
          eq(memberTable.guildId, guildId),
        ),
      )
      .innerJoin(
        eventHeroNpcTable,
        and(
          eq(eventHeroNpcTable.eventId, eventRankingTable.eventId),
          eq(eventHeroNpcTable.npcName, eventRankingTable.heroNpcName),
        ),
      )
      .innerJoin(
        eventHeroKillTable,
        eq(eventHeroKillTable.heroNpcId, eventHeroNpcTable.id),
      )
      .innerJoin(
        eventKillPointTable,
        and(
          eq(eventKillPointTable.killId, eventHeroKillTable.id),
          eq(eventKillPointTable.memberId, eventRankingTable.memberId),
        ),
      )
      .where(
        and(
          eq(eventRankingTable.eventId, eventId),
          period.from
            ? gte(effectiveEnd, new Date(period.from).toISOString())
            : undefined,
          period.to
            ? lt(effectiveEnd, new Date(period.to).toISOString())
            : undefined,
          or(
            isNull(eventKillPointTable.confirmationDeadlineAt),
            lte(
              eventKillPointTable.confirmedAt,
              eventKillPointTable.confirmationDeadlineAt,
            ),
          ),
        ),
      )
      .groupBy(eventRankingTable.id, memberTable.id)
      .orderBy(desc(points));
  };

  const getRankingUncached = (
    guildId: string,
    eventId: string,
    period: RankingPeriod,
  ) =>
    Effect.gen(function* () {
      const eventRows = yield* database
        .select({ id: eventTable.id })
        .from(eventTable)
        .where(and(eq(eventTable.id, eventId), eq(eventTable.guildId, guildId)))
        .limit(1);

      if (!eventRows[0]) {
        return yield* new ResourceNotFoundError("Event not found");
      }

      const rows = yield* period.from || period.to
        ? periodRanking(guildId, eventId, period)
        : database
            .select({ ranking: eventRankingTable, member: memberTable })
            .from(eventRankingTable)
            .innerJoin(
              memberTable,
              eq(memberTable.id, eventRankingTable.memberId),
            )
            .where(
              and(
                eq(eventRankingTable.eventId, eventId),
                eq(memberTable.guildId, guildId),
              ),
            )
            .orderBy(desc(eventRankingTable.totalPoints));

      const memberIds = [...new Set(rows.map(({ member }) => member.id))];

      const roles =
        memberIds.length === 0
          ? []
          : yield* memberDisplayRolesQuery(database, memberIds);

      const rolesByMember = displayRolesByMember(roles);

      return rows.map(({ ranking, member }) => ({
        ...ranking,
        member: {
          id: member.id,
          name: member.name,
          avatar: member.avatar,
          userId: member.userId,
          roles: rolesByMember.get(member.id) ?? [],
        },
      }));
    }).pipe(
      withAdapterSpan("events.ranking.read.load", "events.ranking.drizzle"),
    );

  return {
    getRanking(guildId: string, eventId: string, period: RankingPeriod = {}) {
      const key = cache.getEventEntry(guildId, eventId, "ranking:v3", period);

      return cache
        .getOrSet(key, CachedEventRankingResponse, () =>
          getRankingUncached(guildId, eventId, period),
        )
        .pipe(Effect.withSpan("events.ranking.read"));
    },

    getEditHistories(guildId: string, eventId: string, rankingIds: string[]) {
      if (rankingIds.length === 0) return Effect.succeed(new Map());

      return Effect.gen(function* () {
        const histories = yield* database
          .select({ history: eventPointsEditHistoryTable })
          .from(eventPointsEditHistoryTable)
          .innerJoin(
            eventRankingTable,
            eq(eventRankingTable.id, eventPointsEditHistoryTable.rankingId),
          )
          .innerJoin(eventTable, eq(eventTable.id, eventRankingTable.eventId))
          .where(
            and(
              inArray(eventPointsEditHistoryTable.rankingId, rankingIds),
              eq(eventTable.id, eventId),
              eq(eventTable.guildId, guildId),
            ),
          )
          .orderBy(desc(eventPointsEditHistoryTable.editedAt))
          .pipe(Effect.map((rows) => rows.map(({ history }) => history)));

        const { byUserId: names } = yield* findMemberNames(database, guildId, {
          userIds: histories.map((row) => row.editedByUserId),
        });

        return Map.groupBy(
          histories.map((history) => ({
            ...history,
            deltaPoints: roundEventDisplayValue(
              history.newPoints - history.previousPoints,
            ),
            editedByName: names.get(history.editedByUserId) ?? null,
          })),
          (history) => history.rankingId,
        );
      }).pipe(
        withAdapterSpan("events.ranking.editHistory", "events.ranking.drizzle"),
      );
    },
  };
};

export type EventRankingRead = ReturnType<typeof makeEventRankingRead>;
