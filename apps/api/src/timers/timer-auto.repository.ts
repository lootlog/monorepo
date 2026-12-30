import { requireTimersMember } from "./timer-member.js";
import { selectTimersWithActors, withTimerActors } from "./timer-query.js";
import { timerIdentifierCondition } from "./timer-selection.js";
import { activeEventHeroCondition } from "#src/events/event-scope-query";
import { getTimerHistoryValues } from "./timer-restore-snapshot.js";
import { pruneTimerHistory } from "./timer-history-retention.js";
import { upsertActorCharacter } from "./timer-actor-snapshot.js";
import { and, eq, gte, inArray, desc, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { DEFAULT_RESPAWN_RANDOMNESS } from "@lootlog/domain/timers";
import { normalizeNpcIcon } from "@lootlog/domain/npc-icon";
import { closeKilledHeroHunt } from "./timer-hero-hunt.js";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import {
  timerHistoryEntryTable,
  timerTable,
} from "#src/database/drizzle/timer.schema";
import { eventHeroCheckOutboxTable } from "#src/database/drizzle/event-hero-check-outbox.schema";
import {
  buildEventHeroKillJobId,
  createEventHeroKillJobData,
  getEventHeroKillWindowKey,
} from "#src/events/kills/event-hero-kill-job";
import { TimerHistoryAction } from "#src/timers/timers.types";
import { buildTimerKey, buildTimerLockKey } from "#src/timers/timer-key";
import { getEventHeroSyntheticNpcId } from "@lootlog/domain/npc-identity";
import type { CreateAutoTimerRequest } from "#src/contracts/timers/schemas";
import type { TimersIdentity } from "./timers-data.js";
import { TimersInvariantViolation } from "./timer-errors.js";
import { timerNpcTemplateId } from "#src/timers/timer-projection";
import {
  calculateSpawnWindow,
  findSameEntranceTimer,
  getReportedEntranceClosesAt,
  makeNpc,
  getEntranceRespBaseSeconds,
} from "./timer-auto-report.js";

export const DEDUP_TTL_SECONDS = 30;

export interface AutoTimerPersistencePorts {
  readonly withLock: <A, E>(
    key: string,
    effect: Effect.Effect<A, E>,
  ) => Effect.Effect<A, E | unknown>;
}

const migrateSyntheticTimer = (
  database: Pick<typeof ApiDatabase.Service, "delete" | "select">,
  options: {
    readonly guildId: string;
    readonly world: string;
    readonly npcId: number;
    readonly npcName: string;
  },
) =>
  Effect.gen(function* () {
    const now = new Date(yield* Clock.currentTimeMillis);

    const heroes = yield* database
      .select({ hero: eventHeroNpcTable })
      .from(eventHeroNpcTable)
      .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
      .where(
        and(
          activeEventHeroCondition(options.guildId, options.world, now),
          eq(eventHeroNpcTable.npcName, options.npcName),
          isNull(eventHeroNpcTable.npcId),
        ),
      );

    const keys = heroes
      .map(({ hero }) => getEventHeroSyntheticNpcId(hero.id))
      .filter((id) => id !== options.npcId)
      .map((id) => buildTimerKey(id, options.npcName));

    if (!keys.length) return [];

    const condition = and(
      eq(timerTable.guildId, options.guildId),
      eq(timerTable.world, options.world),
      inArray(timerTable.timerKey, keys),
      isNull(timerTable.deletedAt),
    );

    const previous = yield* database
      .select()
      .from(timerTable)
      .where(condition)
      .orderBy(desc(timerTable.updatedAt), timerTable.timerKey)
      .for("update");

    if (!previous.length) return [];
    yield* database.delete(timerTable).where(
      and(
        condition,
        inArray(
          timerTable.timerKey,
          previous.map((row) => row.timerKey),
        ),
      ),
    );

    return previous;
  });

type TimerRow = typeof timerTable.$inferSelect;

const insertEventHeroCheck = (
  transaction: Pick<typeof ApiDatabase.Service, "insert">,
  {
    guildId,
    payload,
    timer,
    previousTimer,
  }: {
    readonly guildId: string;
    readonly payload: CreateAutoTimerRequest;
    readonly timer: TimerRow;
    readonly previousTimer: TimerRow | null;
  },
) => {
  const check = {
    guildId,
    world: payload.world,
    npcId: payload.npc.id,
    npcName: payload.npc.name,
    npcIcon: normalizeNpcIcon(payload.npc.icon),
    npcLvl: payload.npc.lvl,
    timerData: {
      killedAt: timer.updatedAt,
      minSpawnTime: timer.minSpawnTime,
      maxSpawnTime: timer.maxSpawnTime,
      memberId: timer.createdById,
      previousMinSpawnTime: previousTimer?.minSpawnTime ?? null,
      previousMaxSpawnTime: previousTimer?.maxSpawnTime ?? null,
      windowOpenedAt: previousTimer?.windowOpenedAt ?? null,
    },
  };

  return transaction.insert(eventHeroCheckOutboxTable).values({
    guildId,
    jobId: buildEventHeroKillJobId({
      guildId,
      world: payload.world,
      npcId: payload.npc.id,
      windowKey: getEventHeroKillWindowKey(check.timerData),
      isManualClose: false,
    }),
    payload: createEventHeroKillJobData(check, false),
  });
};

const readTimerState = Effect.fnUntraced(function* (
  database: Pick<typeof ApiDatabase.Service, "select">,
  guildId: string,
  world: string,
  timerKey: string,
  startedAt: Date,
) {
  const timerScope = timerIdentifierCondition(guildId, world, timerKey);
  const dedupSince = new Date(startedAt.getTime() - DEDUP_TTL_SECONDS * 1000);

  const current = database
    .select()
    .from(timerTable)
    .where(timerScope)
    .as("currentTimer");

  const recent = database
    .select({
      timerKey: timerHistoryEntryTable.timerKey,
      memberId: timerHistoryEntryTable.actorMemberId,
      minSpawnTime: timerHistoryEntryTable.minSpawnTime,
      maxSpawnTime: timerHistoryEntryTable.maxSpawnTime,
    })
    .from(timerHistoryEntryTable)
    .where(
      and(
        eq(timerHistoryEntryTable.guildId, guildId),
        eq(timerHistoryEntryTable.world, world),
        eq(timerHistoryEntryTable.timerKey, timerKey),
        eq(timerHistoryEntryTable.action, TimerHistoryAction.CREATE),
        gte(timerHistoryEntryTable.createdAt, dedupSince),
      ),
    )
    .orderBy(desc(timerHistoryEntryTable.createdAt))
    .limit(1)
    .as("recentCreate");

  const [state] = yield* database
    .select()
    .from(current)
    .fullJoin(recent, eq(current.timerKey, recent.timerKey));

  const creation = state?.recentCreate;

  if (!creation)
    return { _tag: "New" as const, previousTimer: state?.currentTimer ?? null };

  if (!creation.minSpawnTime || !creation.maxSpawnTime)
    return { _tag: "Duplicate" as const };

  const [stored] = yield* selectTimersWithActors(database)
    .where(
      and(
        timerScope,
        isNull(timerTable.deletedAt),
        eq(timerTable.wasReset, false),
        eq(timerTable.createdById, creation.memberId),
        eq(timerTable.minSpawnTime, creation.minSpawnTime),
        eq(timerTable.maxSpawnTime, creation.maxSpawnTime),
      ),
    )
    .limit(1);

  return stored
    ? { _tag: "Unpublished" as const, projection: withTimerActors(stored) }
    : { _tag: "Duplicate" as const };
});

export const persistAutoTimer = (
  database: typeof ApiDatabase.Service,
  ports: AutoTimerPersistencePorts,
  identity: TimersIdentity,
  payload: CreateAutoTimerRequest,
  {
    guildId,
    timerNpcId,
    timerKey,
  }: {
    readonly guildId: string;
    readonly timerNpcId: number;
    readonly timerKey: string;
  },
) =>
  ports.withLock(
    buildTimerLockKey(guildId, payload.world, timerKey),
    database.transaction((transaction) =>
      Effect.gen(function* () {
        const startedAt = new Date(yield* Clock.currentTimeMillis);

        const member = yield* requireTimersMember(
          transaction,
          guildId,
          identity.discordId,
        );

        const state = yield* readTimerState(
          transaction,
          guildId,
          payload.world,
          timerKey,
          startedAt,
        );

        if (state._tag !== "New") return state;
        let previousTimer = state.previousTimer;

        const entranceClosesAt = getReportedEntranceClosesAt(
          payload,
          startedAt,
        );

        const respBaseSeconds = entranceClosesAt
          ? getEntranceRespBaseSeconds(payload, previousTimer)
          : payload.respBaseSeconds;

        const window = yield* calculateSpawnWindow(
          payload,
          startedAt,
          respBaseSeconds,
        );

        const sameEntrance = findSameEntranceTimer(
          previousTimer,
          entranceClosesAt,
        );

        if (sameEntrance) {
          return { _tag: "Duplicate" as const };
        }

        const actorCharacter = yield* upsertActorCharacter(
          transaction,
          payload.world,
          payload.actorCharacter,
        );

        const migrated = previousTimer
          ? []
          : yield* migrateSyntheticTimer(transaction, {
              guildId,
              world: payload.world,
              npcId: timerNpcId,
              npcName: payload.npc.name,
            });

        previousTimer ??= migrated[0] ?? null;
        const now = new Date(yield* Clock.currentTimeMillis);
        const npc = makeNpc(payload, timerNpcTemplateId(previousTimer?.npc));

        const timerUpdate = {
          createdById: member.id,
          ...window,
          latestRespBaseSeconds: respBaseSeconds,
          latestRespawnRandomness:
            payload.respawnRandomness ?? DEFAULT_RESPAWN_RANDOMNESS,
          wasReset: false,
          npc,
          windowOpenedAt: now,
          entranceClosesAt,
          actorCharacterSnapshotId: actorCharacter?.id ?? null,
          actorCharacterLvl: payload.actorCharacter?.lvl ?? null,
          deletedAt: null,
          updatedAt: now,
        };

        const timerRows = yield* transaction
          .insert(timerTable)
          .values({
            ...timerUpdate,
            guildId,
            world: payload.world,
            npcId: timerNpcId,
            timerKey,
            createdAt: now,
          })
          .onConflictDoUpdate({
            target: [timerTable.guildId, timerTable.world, timerTable.timerKey],
            set: timerUpdate,
          })
          .returning();

        const timer = timerRows[0];

        if (!timer)
          return yield* Effect.die(
            new TimersInvariantViolation({ code: "AUTO_UPSERT_NO_ROW" }),
          );
        yield* transaction.insert(timerHistoryEntryTable).values({
          ...getTimerHistoryValues(timer),
          guildId,
          world: payload.world,
          timerKey,
          npcId: timerNpcId,
          npc,
          action: TimerHistoryAction.CREATE,
          actorMemberId: member.id,
          actorCharacterSnapshotId: actorCharacter?.id,
          actorCharacterLvl: payload.actorCharacter?.lvl,
          minSpawnTime: window.minSpawnTime,
          maxSpawnTime: window.maxSpawnTime,
        });

        yield* pruneTimerHistory(transaction, guildId, payload.world, timerKey);

        yield* insertEventHeroCheck(transaction, {
          guildId,
          payload,
          timer,
          previousTimer,
        });

        const closedHunt = yield* closeKilledHeroHunt(transaction, npc.type, {
          guildId,
          world: payload.world,
          heroName: payload.npc.name,
          killedAt: now,
        });

        return {
          _tag: "Created" as const,
          projection: { ...timer, member, actorCharacter },
          previousTimer,
          migrated: migrated.map(({ npcId, timerKey }) => ({
            npcId,
            timerKey,
          })),
          ...closedHunt,
        };
      }),
    ),
  );
