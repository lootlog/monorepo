import { and, eq, inArray, lte, isNotNull } from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import { chunk } from "es-toolkit";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { isJsonObject } from "#src/database/json";
import {
  eventHeroKillTable as kills,
  eventHeroNpcTable as targets,
  eventScoringRevisionTable as revisions,
  eventTable as events,
  eventKillPointTable as credits,
} from "#src/database/drizzle/event.schema";
import { memberTable as members } from "#src/database/drizzle/organization.schema";
import { evidenceSchema } from "./event-attendance.js";
import { verifiedParty } from "./event-victory.js";
import type { EventPoints } from "./event-points.service.js";
import { decodeScoringConfig } from "./event-scoring-revision.js";
import { withEventLock } from "./event-points.repository.js";
import type { EventReadCache } from "../catalog/event-read-cache.service.js";

type OnlineCheck = (input: {
  world: string;
  at: number;
  userIds: readonly string[];
}) => Effect.Effect<readonly string[], unknown>;

type Evidence = typeof evidenceSchema.Type;

type Member = { id: number; userId: string | null };

const confirmOnline = Effect.fnUntraced(function* (
  online: OnlineCheck,
  scope: { world: string; at: number },
  candidates: Member[],
) {
  const verified = new Set<string>();

  for (const userIds of chunk(
    candidates.flatMap((person) => (person.userId ? [person.userId] : [])),
    500,
  )) {
    for (const id of yield* online({ ...scope, userIds }).pipe(
      Effect.timeout("5 seconds"),
    ))
      verified.add(id);
  }

  return new Set(
    candidates.flatMap((person) =>
      person.userId && verified.has(person.userId) ? [person.id] : [],
    ),
  );
});

function confirmationsFor(
  evidence: Evidence,
  participants: Member[],
  party: Effect.Success<ReturnType<typeof verifiedParty>>,
) {
  const confirmations = { ...evidence.confirmations };

  if (!party) return confirmations;

  const present = new Set(evidence.activeGuards);

  for (const { id, userId } of participants) {
    if (!userId) continue;
    const old = confirmations[id];

    if (
      old?.winningFight !== undefined ||
      old?.guardedWithoutFight !== undefined
    )
      continue;

    if (party.winners.has(userId))
      confirmations[id] = {
        ...old,
        winningFight: true,
        guardedWithoutFight: false,
      };
    else if (party.complete && present.has(id))
      confirmations[id] = {
        ...old,
        winningFight: false,
        guardedWithoutFight: true,
      };
  }

  return confirmations;
}

const saveOnlinePoints = Effect.fnUntraced(function* (
  db: ApiDatabaseValue,
  killId: string,
  evidence: Evidence,
  online: Set<number>,
  now: number,
) {
  const rows = Object.entries(evidence.pendingOnline ?? {}).flatMap(
    ([memberKey, [timeOnMapSeconds, afkPercentage, wasPresent, confirm]]) => {
      const memberId = Number(memberKey);

      if (!online.has(memberId)) return [];

      return [
        {
          id: Bun.randomUUIDv7(),
          memberId,
          killId,
          points: 0,
          basePoints: 0,
          wasPresent,
          timeOnMapSeconds,
          afkPercentage,
          confirmedAt: confirm ? null : new Date(now),
          confirmationDeadlineAt: confirm
            ? new Date(now + confirm * 60000)
            : null,
        },
      ];
    },
  );

  if (rows.length) yield* db.insert(credits).values(rows).onConflictDoNothing();
});

export const makeEventVerification = (
  db: ApiDatabaseValue,
  points: Pick<EventPoints, "recalculateEventPoints">,
  cache: Pick<EventReadCache, "invalidateEvent">,
  online: OnlineCheck,
) => {
  const verify = Effect.fn("events.verify")(function* (
    kill: typeof kills.$inferSelect,
  ) {
    const evidence = yield* Schema.decodeUnknownEffect(evidenceSchema)(
      kill.scoringEvidence,
    );

    const [event] = yield* db
      .select({ guildId: events.guildId, id: events.id, world: events.world })
      .from(targets)
      .innerJoin(events, eq(events.id, targets.eventId))
      .where(eq(targets.id, kill.heroNpcId));

    if (!event || !kill.verificationDueAt) return;

    const ids = Array.from(
      new Set(
        evidence.intervals
          .map(([id]) => id)
          .concat(Object.keys(evidence.pendingOnline ?? {}).map(Number)),
      ),
    );

    const candidates = ids.length
      ? yield* db
          .select({ id: members.id, userId: members.globalUserId })
          .from(members)
          .where(
            and(
              eq(members.guildId, event.guildId),
              eq(members.active, true),
              inArray(members.id, ids),
              isNotNull(members.globalUserId),
            ),
          )
      : [];

    const at = Math.min(
      kill.killedAt.getTime(),
      kill.maxSpawnTimeAtKill.getTime(),
    );

    const onlineIds = evidence.pendingOnline
      ? yield* confirmOnline(
          online,
          { world: event.world, at },
          candidates.filter(
            (row) => evidence.pendingOnline?.[row.id] !== undefined,
          ),
        )
      : new Set<number>();

    const party = evidence.fightNpcId
      ? yield* verifiedParty(
          db,
          event.guildId,
          event.world,
          evidence.fightNpcId,
          kill.killedAt,
        )
      : undefined;

    const lease = kill.verificationDueAt;
    yield* withEventLock(
      db,
      event.id,
      Effect.gen(function* () {
        const [current] = yield* db
          .select({ data: kills.scoringEvidence, config: revisions.config })
          .from(kills)
          .innerJoin(
            revisions,
            and(
              eq(revisions.id, kills.scoringRevisionId),
              eq(revisions.eventId, event.id),
            ),
          )
          .where(and(eq(kills.id, kill.id), eq(kills.verificationDueAt, lease)))
          .for("update", { of: kills });

        if (
          !current ||
          !isJsonObject(current.data) ||
          !Schema.is(evidenceSchema)(current.data)
        )
          return;

        const {
          pendingOnline,
          fightNpcId: _,
          activeGuards: _activeGuards,
          ...saved
        } = current.data;

        const accepted = (id: number) =>
          !pendingOnline ||
          pendingOnline[id] === undefined ||
          onlineIds.has(id);

        const confirmations = confirmationsFor(
          current.data,
          candidates.filter((row) => accepted(row.id)),
          party,
        );

        const intervals = saved.intervals.filter(([id]) => accepted(id));

        if (pendingOnline)
          yield* saveOnlinePoints(
            db,
            kill.id,
            current.data,
            onlineIds,
            yield* Clock.currentTimeMillis,
          );
        const config = decodeScoringConfig(current.config);
        yield* db
          .update(kills)
          .set({
            verificationDueAt: null,
            scoringEvidence: { ...saved, intervals, confirmations },
          })
          .where(eq(kills.id, kill.id));

        if (
          onlineIds.size ||
          (party &&
            config.scoringMode === "ADVANCED" &&
            JSON.stringify(saved.confirmations ?? {}) !==
              JSON.stringify(confirmations))
        ) {
          yield* points.recalculateEventPoints(event.id, 0, {
            killId: kill.id,
            correct: Effect.succeed(config),
          });
        }
      }),
    );
    yield* cache.invalidateEvent(event.guildId, event.id);
  });

  return Effect.fn("events.verifyDue")(function* () {
    const now = yield* Clock.currentTimeMillis;

    const due = db
      .select({ id: kills.id })
      .from(kills)
      .where(lte(kills.verificationDueAt, new Date(now)))
      .orderBy(kills.verificationDueAt)
      .limit(15)
      .for("update", { skipLocked: true });

    const rows = yield* db
      .update(kills)
      .set({ verificationDueAt: new Date(now + 120000) })
      .where(inArray(kills.id, due))
      .returning();

    yield* Effect.forEach(
      rows,
      (kill) =>
        verify(kill).pipe(
          Effect.catch(() =>
            Effect.logWarning("Event verification deferred", {
              killId: kill.id,
            }),
          ),
        ),
      { concurrency: 3, discard: true },
    );
  });
};
