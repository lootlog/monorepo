import { recordEventAction } from "#src/events/event-audit";
import { withEventLock } from "./event-points.repository.js";
import { canViewEventHero } from "@lootlog/domain/event-hero-visibility";
import {
  getEffectiveCapabilities,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import {
  adapterOperation,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import {
  isKillPointCountedInRanking,
  roundPoints,
} from "#src/events/kills/event-ranking-policy";
import { invalidateEventCache } from "#src/events/catalog/event-read-cache.service";
import type { CanonicalRabbitEvent } from "@lootlog/protocol/rabbit/events";
import { selectEventKillPoints } from "#src/events/kills/event-point-query";
import { and, eq, ne } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroKillTable,
  eventHeroNpcTable,
  eventKillPointTable,
  eventPointsEditHistoryTable,
  eventRankingTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import type { RedisService } from "#src/redis/redis.service";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import type {
  UpdateKillPointRequest,
  UpdateRankingPointsRequest,
} from "#src/contracts/events/schemas";

export type PointEditor = {
  userId: string;
  accessPolicy: AccessPolicy;
  roles: ReadonlyArray<{
    lvlRangeFrom: number | null;
    lvlRangeTo: number | null;
  }>;
};

export interface EventRankingPublisher {
  readonly publish: <Key extends typeof RabbitRoutingKey.EVENT_RANKING_UPDATE>(
    routingKey: Key,
    payload: CanonicalRabbitEvent<Key>,
  ) => Effect.Effect<void, unknown>;
}

const normalizeComment = (comment?: string | null) => {
  const trimmed = comment?.trim();

  return trimmed ? trimmed : null;
};

export const makeEventPointEdits = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "invalidateScopes">,
  publisher: EventRankingPublisher,
) => {
  const query = adapterOperation("events.points.drizzle");

  const afterEdit = (guildId: string, eventId: string) =>
    Effect.all(
      [
        invalidateEventCache(
          redis,
          guildId,
          eventId,
          "Failed to invalidate event ranking cache",
        ),
        publisher
          .publish(RabbitRoutingKey.EVENT_RANKING_UPDATE, { guildId, eventId })
          .pipe(
            Effect.catch((error) =>
              Effect.logWarning("Failed to publish event ranking update", {
                error,
              }),
            ),
            withAdapterSpan("events.points.publish", "events.rabbitmq"),
          ),
      ],
      { concurrency: "unbounded", discard: true },
    );

  const hasCountedKillAdjustment = (
    eventId: string,
    memberId: number,
    heroNpcName: string,
  ) =>
    query(
      "events.points.manualKillPoints",
      database
        .select({
          confirmationDeadlineAt: eventKillPointTable.confirmationDeadlineAt,
          confirmedAt: eventKillPointTable.confirmedAt,
        })
        .from(eventKillPointTable)
        .innerJoin(
          eventHeroKillTable,
          eq(eventHeroKillTable.id, eventKillPointTable.killId),
        )
        .innerJoin(
          eventHeroNpcTable,
          eq(eventHeroNpcTable.id, eventHeroKillTable.heroNpcId),
        )
        .where(
          and(
            eq(eventKillPointTable.memberId, memberId),
            ne(eventKillPointTable.manualAdjustmentPoints, 0),
            eq(eventHeroNpcTable.eventId, eventId),
            eq(eventHeroNpcTable.npcName, heroNpcName),
          ),
        ),
    ).pipe(Effect.map((points) => points.some(isKillPointCountedInRanking)));

  return {
    updateRanking: Effect.fn("updateRankingPoints")(function* (
      guild: { id: string },
      eventId: string,
      rankingId: string,
      data: UpdateRankingPointsRequest,
      caller: PointEditor,
    ) {
      const result = yield* withEventLock(
        database,
        eventId,
        Effect.gen(function* () {
          const scoped = yield* query(
            "events.points.updateRanking.find",
            database
              .select({
                ranking: eventRankingTable,
                npcLvl: eventHeroNpcTable.npcLvl,
              })
              .from(eventRankingTable)
              .innerJoin(
                eventHeroNpcTable,
                and(
                  eq(eventHeroNpcTable.eventId, eventRankingTable.eventId),
                  eq(eventHeroNpcTable.npcName, eventRankingTable.heroNpcName),
                ),
              )
              .innerJoin(
                eventTable,
                eq(eventTable.id, eventRankingTable.eventId),
              )
              .where(
                and(
                  eq(eventRankingTable.id, rankingId),
                  eq(eventTable.id, eventId),
                  eq(eventTable.guildId, guild.id),
                ),
              )
              .limit(1),
          );

          const [target] = scoped;

          if (
            !target ||
            !canViewEventHero(
              target,
              caller.roles,
              getEffectiveCapabilities(caller.accessPolicy),
            )
          )
            return yield* new ResourceNotFoundError("Ranking not found");
          const ranking = target.ranking;
          const delta = roundPoints(data.pointsDelta);

          if (delta === 0) return ranking;
          const totalPoints = roundPoints(ranking.totalPoints + delta);

          const manualAdjustmentPoints = roundPoints(
            ranking.manualAdjustmentPoints + delta,
          );

          const killAdjusted = yield* hasCountedKillAdjustment(
            eventId,
            ranking.memberId,
            ranking.heroNpcName,
          );

          const updated = yield* query(
            "events.points.updateRanking.transaction",
            Effect.gen(function* () {
              yield* database.insert(eventPointsEditHistoryTable).values({
                id: Bun.randomUUIDv7(),
                rankingId,
                previousPoints: ranking.totalPoints,
                newPoints: totalPoints,
                editType: "RANKING",
                editedByUserId: caller.userId,
                comment: normalizeComment(data.comment),
              });

              const rows = yield* database
                .update(eventRankingTable)
                .set({
                  totalPoints,
                  manualAdjustmentPoints,
                  pointsModified: manualAdjustmentPoints !== 0 || killAdjusted,
                  updatedAt: new Date(yield* Clock.currentTimeMillis),
                })
                .where(eq(eventRankingTable.id, rankingId))
                .returning();

              if (rows[0]) yield* recordEventAction(database);

              return rows[0];
            }),
          );

          return updated;
        }),
      );

      if (roundPoints(data.pointsDelta) !== 0)
        yield* afterEdit(guild.id, eventId);

      return result;
    }),

    updateKillPoint: Effect.fn("updateEventKillPoint")(function* (
      guild: { id: string },
      eventId: string,
      killId: string,
      killPointId: string,
      data: UpdateKillPointRequest,
      caller: PointEditor,
    ) {
      const result = yield* withEventLock(
        database,
        eventId,
        Effect.gen(function* () {
          const scoped = yield* query(
            "events.points.updateKillPoint.find",
            selectEventKillPoints(database)
              .innerJoin(
                eventTable,
                eq(eventTable.id, eventHeroNpcTable.eventId),
              )
              .where(
                and(
                  eq(eventKillPointTable.id, killPointId),
                  eq(eventHeroKillTable.id, killId),
                  eq(eventTable.id, eventId),
                  eq(eventTable.guildId, guild.id),
                ),
              )
              .limit(1),
          );

          const row = scoped[0];

          if (
            !row ||
            !canViewEventHero(
              row.hero,
              caller.roles,
              getEffectiveCapabilities(caller.accessPolicy),
            )
          )
            return yield* new ResourceNotFoundError("Kill point not found");
          const delta = roundPoints(data.pointsDelta);

          if (delta === 0)
            return { ...row.point, kill: { ...row.kill, heroNpc: row.hero } };
          const points = roundPoints(row.point.points + delta);

          const manualAdjustmentPoints = roundPoints(
            row.point.manualAdjustmentPoints + delta,
          );

          const rankingRows = isKillPointCountedInRanking(row.point)
            ? yield* query(
                "events.points.updateKillPoint.ranking",
                database
                  .select()
                  .from(eventRankingTable)
                  .where(
                    and(
                      eq(eventRankingTable.eventId, eventId),
                      eq(eventRankingTable.memberId, row.point.memberId),
                      eq(eventRankingTable.heroNpcName, row.hero.npcName),
                    ),
                  )
                  .limit(1),
              )
            : [];

          const updated = yield* query(
            "events.points.updateKillPoint.transaction",
            Effect.gen(function* () {
              const pointsRows = yield* database
                .update(eventKillPointTable)
                .set({ points, manualAdjustmentPoints })
                .where(eq(eventKillPointTable.id, killPointId))
                .returning();

              const ranking = rankingRows[0];

              if (ranking) {
                const rankingPoints = roundPoints(ranking.totalPoints + delta);

                const killAdjusted = yield* hasCountedKillAdjustment(
                  eventId,
                  ranking.memberId,
                  ranking.heroNpcName,
                );

                yield* database
                  .update(eventRankingTable)
                  .set({
                    totalPoints: rankingPoints,
                    pointsModified:
                      ranking.manualAdjustmentPoints !== 0 || killAdjusted,
                    updatedAt: new Date(yield* Clock.currentTimeMillis),
                  })
                  .where(eq(eventRankingTable.id, ranking.id));
                yield* database.insert(eventPointsEditHistoryTable).values({
                  id: Bun.randomUUIDv7(),
                  rankingId: ranking.id,
                  previousPoints: ranking.totalPoints,
                  newPoints: rankingPoints,
                  editType: "KILL_POINT",
                  editedByUserId: caller.userId,
                  comment: normalizeComment(data.comment),
                });
              }

              if (pointsRows[0])
                yield* recordEventAction(database, { heroId: row.hero.id });

              return pointsRows[0];
            }),
          );

          return updated;
        }),
      );

      if (roundPoints(data.pointsDelta) !== 0)
        yield* afterEdit(guild.id, eventId);

      return result;
    }),
  };
};

export type EventPointEdits = ReturnType<typeof makeEventPointEdits>;
