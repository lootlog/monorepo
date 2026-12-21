import { findMembershipMaps } from "../monitoring/event-map-membership.js";
import { heroSightingTable } from "#src/database/drizzle/hero-sighting.schema";
import { getHeroSightingKey } from "@lootlog/domain/hero-sightings";
import {
  resolveScoringRevision,
  type ScoringConfig,
} from "./event-scoring-revision.js";
import {
  and,
  desc,
  asc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  or,
} from "drizzle-orm";
import { ResourceConflictError } from "@lootlog/protocol/http/errors";
import type { JsonValue } from "#src/database/json";
import { eventSettlementOutboxTable } from "#src/database/drizzle/event-settlement-outbox.schema";
import type { SettlementMessage } from "./event-settlement-outbox.js";
import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  eventWindowTable,
  eventTable,
  eventHeroKillTable,
  eventHeroNpcTable,
  eventKillPointTable,
  eventMapAssignmentHistoryTable,
  eventMapToMemberTable,
} from "#src/database/drizzle/event.schema";

type Database = ApiDatabaseValue;

type KillPointInsert = Omit<typeof eventKillPointTable.$inferInsert, "id">;

const isFirstSpawn = Effect.fnUntraced(function* (
  database: Pick<ApiDatabaseValue, "select">,
  {
    heroNpcId,
    outcome,
    killedAt,
  }: { heroNpcId: string; outcome: "KILL" | "EFFORT"; killedAt: Date },
  window: typeof eventWindowTable.$inferSelect | undefined,
) {
  if (outcome !== "KILL") return false;
  const start = window?.minSpawnTime ?? killedAt;

  const [earlier] = yield* database
    .select({ id: eventHeroKillTable.id })
    .from(eventHeroKillTable)
    .where(
      and(
        eq(eventHeroKillTable.heroNpcId, heroNpcId),
        lte(eventHeroKillTable.minSpawnTimeAtKill, start),
      ),
    )
    .unionAll(
      database
        .select({ id: eventWindowTable.id })
        .from(eventWindowTable)
        .where(
          and(
            eq(eventWindowTable.heroNpcId, heroNpcId),
            eq(eventWindowTable.outcome, "REVIEW"),
            lt(eventWindowTable.minSpawnTime, start),
          ),
        ),
    )
    .limit(1);

  return !earlier;
});

export const makeEventKillStore = (database: ApiDatabaseValue) => {
  function run<A>(
    operation: (database: Database) => Effect.Effect<A, unknown>,
  ) {
    return operation(database);
  }

  function updateHero(
    id: string,
    data: Partial<typeof eventHeroNpcTable.$inferInsert>,
  ) {
    return run((database) =>
      database
        .update(eventHeroNpcTable)
        .set(data)
        .where(
          and(
            eq(eventHeroNpcTable.id, id),
            data.npcId !== null && data.npcId !== undefined
              ? or(
                  isNull(eventHeroNpcTable.npcId),
                  eq(eventHeroNpcTable.npcId, data.npcId),
                )
              : undefined,
          ),
        )
        .returning(),
    ).pipe(Effect.map((rows) => rows[0]));
  }

  const lockTarget = Effect.fnUntraced(function* (params: {
    eventId: string;
    guildId: string;
    heroNpcId: string;
  }) {
    const [lockedEvent] = yield* database
      .select()
      .from(eventTable)
      .where(
        and(
          eq(eventTable.id, params.eventId),
          eq(eventTable.guildId, params.guildId),
        ),
      )
      .for("share");

    const [lockedHero] = yield* database
      .select()
      .from(eventHeroNpcTable)
      .where(
        and(
          eq(eventHeroNpcTable.id, params.heroNpcId),
          isNull(eventHeroNpcTable.retiredAt),
          eq(eventHeroNpcTable.eventId, params.eventId),
        ),
      )
      .for("update");

    if (!lockedHero || !lockedEvent) return null;

    return { lockedHero, lockedEvent };
  });

  function settleWindow<A extends { kill: { id: string } } | null>(
    params: {
      heroNpcId: string;
      windowId?: string;
      isManualClose: boolean;
      killedAt: Date;
      outcome: "KILL" | "EFFORT";
      resolvedBy?: number;
      reason?: string;
      eventId: string;
      guildId: string;
      publication: Omit<SettlementMessage, "killId" | "maps">;
      next?: { minSpawnTime: Date; maxSpawnTime: Date; actorMemberId: number };
    },
    settle: (
      window: typeof eventWindowTable.$inferSelect | undefined,
      first: boolean,
      revision: { id: string; config: ScoringConfig },
      maps: Effect.Success<ReturnType<typeof findMembershipMaps>>,
    ) => Effect.Effect<A, unknown>,
  ) {
    return database.transaction((transaction) =>
      Effect.gen(function* () {
        const target = yield* lockTarget(params);

        if (!target) return null;
        const { lockedHero, lockedEvent } = target;
        const maps = yield* findMembershipMaps(transaction, params.heroNpcId);

        const finish = Effect.fnUntraced(function* (killId: string | null) {
          if (params.next) {
            yield* transaction.insert(eventWindowTable).values({
              ...params.next,
              id: Bun.randomUUIDv7(),
              heroNpcId: params.heroNpcId,
              openedAt: params.killedAt,
              isFirst: false,
            });
          }

          yield* transaction.insert(eventSettlementOutboxTable).values({
            guildId: params.guildId,
            payload: {
              ...params.publication,
              killId,
              maps: maps
                .filter((m) => !m.retiredAt)
                .map(({ id, mapId, mapName }) => ({ id, mapId, mapName })),
            },
          });
        });

        const [local] = yield* transaction
          .select()
          .from(eventWindowTable)
          .where(
            and(
              eq(eventWindowTable.heroNpcId, params.heroNpcId),
              isNull(eventWindowTable.closedAt),
              params.windowId
                ? eq(eventWindowTable.id, params.windowId)
                : and(
                    isNull(eventWindowTable.outcome),
                    lte(eventWindowTable.openedAt, params.killedAt),
                  ),
            ),
          )
          .for("update");

        if (params.next && local && local.openedAt >= params.killedAt)
          return null;

        if (!local && params.next) {
          const [last] = yield* transaction
            .select({ openedAt: eventWindowTable.openedAt })
            .from(eventWindowTable)
            .where(eq(eventWindowTable.heroNpcId, params.heroNpcId))
            .orderBy(desc(eventWindowTable.openedAt))
            .limit(1);

          if (last) {
            if (last.openedAt < params.killedAt) yield* finish(null);

            return null;
          }
        }

        if (params.windowId && !local)
          return yield* new ResourceConflictError({
            code: "EVENT_WINDOW_CHANGED",
          });

        const tooLate = (current: typeof eventWindowTable.$inferSelect) =>
          !params.isManualClose &&
          (lockedHero.expiryPolicy === "REVIEW" ||
            lockedHero.lateToleranceMinutes !== null) &&
          params.killedAt.getTime() >
            current.maxSpawnTime.getTime() +
              (lockedHero.expiryPolicy === "REVIEW"
                ? 0
                : (lockedHero.lateToleranceMinutes ?? 0) * 60000);

        if (local && tooLate(local)) {
          yield* transaction
            .update(eventWindowTable)
            .set({ outcome: "REVIEW" })
            .where(eq(eventWindowTable.id, local.id));

          yield* finish(null);

          return null;
        }

        const first = yield* isFirstSpawn(transaction, params, local);

        const revision = yield* resolveScoringRevision(
          transaction,
          lockedEvent,
          lockedHero,
          local?.scoringRevisionId,
        );

        const result = yield* settle(local, first, revision, maps);

        if (local && result !== null) {
          yield* transaction
            .update(eventWindowTable)
            .set({
              closedAt: params.killedAt,
              scoringRevisionId: revision.id,
              outcome: params.outcome,
              resolvedBy: params.resolvedBy,
              reason: params.reason,
            })
            .where(eq(eventWindowTable.id, local.id));
        }

        if (result !== null)
          yield* finish(params.outcome === "KILL" ? result.kill.id : null);

        return result;
      }),
    );
  }

  function recordKill(
    params: {
      heroNpcId: string;
      killedAt: Date;
      minSpawnTimeAtKill: Date;
      maxSpawnTimeAtKill: Date;
      timerCreatedById?: number | null;
      isManualClose: boolean;
      windowKey: string;
      scoringRevisionId: string;
      mapIds: string[];
      assignmentOverlapStart: Date;
      outcome: "KILL" | "EFFORT";
      rollover: "KEEP" | "CLEAR" | "CONFIRM";
      reconfirmBy: Date;
    },
    buildPoints: (
      assignments: Array<typeof eventMapAssignmentHistoryTable.$inferSelect>,
      killId: string,
    ) => Effect.Effect<
      { points: KillPointInsert[]; evidence: JsonValue; verify?: boolean },
      unknown
    >,
  ) {
    return run((database) =>
      database.transaction((transaction) =>
        Effect.gen(function* () {
          const killId = Bun.randomUUIDv7();

          const [existing] = yield* transaction
            .select({ id: eventHeroKillTable.id })
            .from(eventHeroKillTable)
            .where(
              and(
                eq(eventHeroKillTable.heroNpcId, params.heroNpcId),
                eq(eventHeroKillTable.windowKey, params.windowKey),
              ),
            )
            .limit(1);

          if (existing) return null;

          const assignments =
            params.mapIds.length === 0
              ? []
              : yield* transaction
                  .select()
                  .from(eventMapAssignmentHistoryTable)
                  .where(
                    and(
                      inArray(
                        eventMapAssignmentHistoryTable.mapId,
                        params.mapIds,
                      ),
                      lte(
                        eventMapAssignmentHistoryTable.assignedAt,
                        params.killedAt,
                      ),
                      or(
                        isNull(eventMapAssignmentHistoryTable.unassignedAt),
                        gte(
                          eventMapAssignmentHistoryTable.unassignedAt,
                          params.assignmentOverlapStart,
                        ),
                      ),
                    ),
                  )
                  .orderBy(asc(eventMapAssignmentHistoryTable.assignedAt));

          const { points, evidence, verify } = yield* buildPoints(
            assignments,
            killId,
          );

          const [kill] = yield* transaction
            .insert(eventHeroKillTable)
            .values({
              id: killId,
              scoringEvidence: evidence,
              verificationDueAt: verify
                ? new Date(params.killedAt.getTime() + 120000)
                : null,
              scoringRevisionId: params.scoringRevisionId,
              outcome: params.outcome,
              heroNpcId: params.heroNpcId,
              killedAt: params.killedAt,
              minSpawnTimeAtKill: params.minSpawnTimeAtKill,
              maxSpawnTimeAtKill: params.maxSpawnTimeAtKill,
              timerCreatedById: params.timerCreatedById ?? null,
              isManualClose: params.isManualClose,
              windowKey: params.windowKey,
            })
            .onConflictDoNothing({
              target: [
                eventHeroKillTable.heroNpcId,
                eventHeroKillTable.windowKey,
                eventHeroKillTable.isManualClose,
              ],
            })
            .returning();

          if (kill === undefined) return null;

          const createdPoints =
            points.length === 0
              ? []
              : yield* transaction
                  .insert(eventKillPointTable)
                  .values(
                    points.map((point) => ({
                      ...point,
                      id: Bun.randomUUIDv7(),
                    })),
                  )
                  .returning();

          if (params.mapIds.length > 0 && params.rollover !== "KEEP") {
            const affected = and(
              inArray(eventMapAssignmentHistoryTable.mapId, params.mapIds),
              isNull(eventMapAssignmentHistoryTable.unassignedAt),
              lte(eventMapAssignmentHistoryTable.assignedAt, params.killedAt),
            );

            const currentMembers = transaction
              .select({ memberId: eventMapAssignmentHistoryTable.memberId })
              .from(eventMapAssignmentHistoryTable)
              .where(
                and(
                  affected,
                  eq(
                    eventMapAssignmentHistoryTable.mapId,
                    eventMapToMemberTable.A,
                  ),
                ),
              );

            const current = and(
              inArray(eventMapToMemberTable.A, params.mapIds),
              inArray(eventMapToMemberTable.B, currentMembers),
            );

            if (params.rollover === "CONFIRM") {
              yield* transaction
                .update(eventMapToMemberTable)
                .set({ reconfirmBy: params.reconfirmBy })
                .where(current);
            } else {
              yield* transaction.delete(eventMapToMemberTable).where(current);
              yield* transaction
                .update(eventMapAssignmentHistoryTable)
                .set({ unassignedAt: params.killedAt })
                .where(affected);
            }
          }

          return {
            kill,
            points: createdPoints,
          };
        }),
      ),
    );
  }

  const detection = Effect.fnUntraced(function* (
    guildId: string,
    world: string,
    npcName: string,
    killedAt: Date,
    start: Date,
    end: Date,
  ) {
    const [sighting] = yield* database
      .select({
        seen: heroSightingTable.firstSeenAt,
        spawned: heroSightingTable.spawnedAt,
        mapName: heroSightingTable.mapName,
      })
      .from(heroSightingTable)
      .where(
        and(
          eq(heroSightingTable.guildId, guildId),
          eq(heroSightingTable.world, world),
          eq(heroSightingTable.heroKey, getHeroSightingKey(npcName)),
          eq(heroSightingTable.state, "ROAMING"),
          eq(heroSightingTable.manual, false),
          eq(heroSightingTable.closeReason, "KILLED"),
          eq(heroSightingTable.closedAt, killedAt),
        ),
      )
      .limit(1);

    if (!sighting) return;
    const at = sighting.spawned ?? sighting.seen;

    if (at < start || at > end) return;

    return { at, mapName: sighting.mapName };
  });

  return { detection, settleWindow, recordKill, updateHero };
};

export type EventKillStore = ReturnType<typeof makeEventKillStore>;
