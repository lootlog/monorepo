import { adapterOperation } from "@lootlog/instrumentation/operation";
import { addRankingRows } from "#src/events/kills/event-points.repository";
import { getTrackingDurationSecondsForRanking } from "#src/events/kills/event-ranking-policy";
import { invalidateEventCache } from "#src/events/catalog/event-read-cache.service";
import {
  filterHeroesByLevel,
  canViewEventHero,
} from "@lootlog/domain/event-hero-visibility";
import { getEffectiveCapabilities } from "@lootlog/domain/access-policy";
import { and, asc, eq, inArray, isNotNull, isNull, lt } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroKillTable,
  eventHeroNpcTable,
  eventKillPointTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import type { RedisService } from "#src/redis/redis.service";
import {
  InvalidRequestError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import type { AcknowledgeExpiredParticipationConfirmationsRequest } from "#src/contracts/events/schemas";
import type {
  EventRankingPublisher,
  PointEditor,
} from "#src/events/kills/event-point-edits";

export type Participant = Pick<PointEditor, "roles" | "accessPolicy"> & {
  member: { id: number };
};

export const makeEventParticipation = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "invalidateScopes">,
  publisher: EventRankingPublisher,
) => {
  const query = adapterOperation("events.participation.drizzle");

  const visibleHeroes = Effect.fnUntraced(function* (
    guildId: string,
    eventId: string,
    caller: Participant,
  ) {
    const rows = yield* query(
      "events.participation.visibleHeroes",
      database
        .select({
          hero: { id: eventHeroNpcTable.id, npcLvl: eventHeroNpcTable.npcLvl },
        })
        .from(eventTable)
        .leftJoin(
          eventHeroNpcTable,
          eq(eventHeroNpcTable.eventId, eventTable.id),
        )
        .where(
          and(eq(eventTable.id, eventId), eq(eventTable.guildId, guildId)),
        ),
    );

    if (rows.length === 0)
      return yield* new ResourceNotFoundError("Event not found");

    return filterHeroesByLevel(
      rows.flatMap(({ hero }) => (hero ? [hero] : [])),
      caller.roles,
      getEffectiveCapabilities(caller.accessPolicy),
    ).map((hero) => hero.id);
  });

  const afterConfirmation = (guildId: string, eventId: string) =>
    Effect.all(
      [
        invalidateEventCache(
          redis,
          guildId,
          eventId,
          "Failed to invalidate participation cache",
        ),
        publisher
          .publish(RabbitRoutingKey.EVENT_RANKING_UPDATE, { guildId, eventId })
          .pipe(
            Effect.catch((error) =>
              Effect.logWarning(
                "Failed to publish participation ranking update",
                { error },
              ),
            ),
          ),
      ],
      { concurrency: "unbounded", discard: true },
    );

  return {
    getPending: Effect.fn("listPendingParticipationConfirmations")(function* (
      guild: { id: string },
      eventId: string,
      caller: Participant,
    ) {
      const ids = yield* visibleHeroes(guild.id, eventId, caller);
      const now = new Date(yield* Clock.currentTimeMillis);

      const rows = yield* query(
        "events.participation.pending",
        database
          .select({
            killId: eventHeroKillTable.id,
            killedAt: eventHeroKillTable.killedAt,
            confirmationDeadlineAt: eventKillPointTable.confirmationDeadlineAt,
            heroNpc: eventHeroNpcTable,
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
              inArray(eventHeroNpcTable.id, ids),
              eq(eventKillPointTable.memberId, caller.member.id),
              isNull(eventKillPointTable.confirmedAt),
              isNotNull(eventKillPointTable.confirmationDeadlineAt),
              isNull(eventKillPointTable.confirmationExpiredAcknowledgedAt),
            ),
          )
          .orderBy(asc(eventKillPointTable.confirmationDeadlineAt)),
      );

      const deadlines = rows.flatMap((row) =>
        row.confirmationDeadlineAt
          ? [{ ...row, confirmationDeadlineAt: row.confirmationDeadlineAt }]
          : [],
      );

      const grouped = Map.groupBy(deadlines, (row) =>
        row.confirmationDeadlineAt < now ? "expired" : "pending",
      );

      return {
        items: grouped.get("pending") ?? [],
        expiredItems: grouped.get("expired")?.reverse() ?? [],
      };
    }),

    acknowledgeExpired: Effect.fn(
      "acknowledgeExpiredParticipationConfirmations",
    )(function* (
      guild: { id: string },
      eventId: string,
      caller: Participant,
      data: AcknowledgeExpiredParticipationConfirmationsRequest,
    ) {
      const ids = yield* visibleHeroes(guild.id, eventId, caller);
      const now = new Date(yield* Clock.currentTimeMillis);

      return yield* query(
        "events.participation.acknowledgeExpired",
        database
          .update(eventKillPointTable)
          .set({ confirmationExpiredAcknowledgedAt: now })
          .where(
            and(
              inArray(
                eventKillPointTable.killId,
                database
                  .select({ id: eventHeroKillTable.id })
                  .from(eventHeroKillTable)
                  .where(
                    and(
                      inArray(eventHeroKillTable.id, data.killIds),
                      inArray(eventHeroKillTable.heroNpcId, ids),
                    ),
                  ),
              ),
              eq(eventKillPointTable.memberId, caller.member.id),
              isNull(eventKillPointTable.confirmedAt),
              lt(eventKillPointTable.confirmationDeadlineAt, now),
              isNull(eventKillPointTable.confirmationExpiredAcknowledgedAt),
            ),
          )
          .returning({ id: eventKillPointTable.id }),
      ).pipe(Effect.map((rows) => ({ acknowledgedCount: rows.length })));
    }),

    confirm: Effect.fn("confirmParticipationForKill")(function* (
      guild: { id: string },
      eventId: string,
      killId: string,
      caller: Participant,
    ) {
      const confirmedNow = yield* database.transaction((transaction) =>
        Effect.gen(function* () {
          const [candidate] = yield* query(
            "events.participation.confirm.find",
            transaction
              .select({
                point: eventKillPointTable,
                npcLvl: eventHeroNpcTable.npcLvl,
                heroName: eventHeroNpcTable.npcName,
                outcome: eventHeroKillTable.outcome,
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
              .innerJoin(
                eventTable,
                eq(eventTable.id, eventHeroNpcTable.eventId),
              )
              .where(
                and(
                  eq(eventKillPointTable.killId, killId),
                  eq(eventKillPointTable.memberId, caller.member.id),
                  eq(eventTable.id, eventId),
                  eq(eventTable.guildId, guild.id),
                ),
              )
              .for("share", { of: [eventTable, eventHeroNpcTable] }),
          );

          if (
            !candidate ||
            !canViewEventHero(
              candidate,
              caller.roles,
              getEffectiveCapabilities(caller.accessPolicy),
            )
          )
            return yield* new ResourceNotFoundError("Kill point not found");
          const deadline = candidate.point.confirmationDeadlineAt;

          if (!deadline || candidate.point.confirmedAt) return false;
          const now = new Date(yield* Clock.currentTimeMillis);

          if (deadline < now)
            return yield* new InvalidRequestError(
              "Confirmation window has expired",
            );

          const [point] = yield* transaction
            .update(eventKillPointTable)
            .set({ confirmedAt: now })
            .where(
              and(
                eq(eventKillPointTable.id, candidate.point.id),
                isNull(eventKillPointTable.confirmedAt),
              ),
            )
            .returning();

          if (!point) return false;
          yield* addRankingRows(transaction, [
            {
              id: Bun.randomUUIDv7(),
              eventId,
              memberId: point.memberId,
              heroNpcName: candidate.heroName,
              totalPoints: point.points,
              totalKills: candidate.outcome === "EFFORT" ? 0 : 1,
              totalTimeSeconds: getTrackingDurationSecondsForRanking(point),
              avgAfkPercentage: point.afkPercentage,
              pointsModified: point.manualAdjustmentPoints !== 0,
              updatedAt: now,
            },
          ]);

          return true;
        }),
      );

      if (confirmedNow) yield* afterConfirmation(guild.id, eventId);

      return { success: true as const, confirmedNow };
    }),
  };
};

export type EventParticipation = ReturnType<typeof makeEventParticipation>;
