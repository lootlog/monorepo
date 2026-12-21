import { decodeScoringConfig } from "./event-scoring-revision.js";
import { EVENT_SCORING_EVIDENCE_FACTORS } from "@lootlog/domain/scoring";
import { and, eq } from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import {
  ResourceConflictError,
  ResourceNotFoundError,
  InvalidRequestError,
} from "@lootlog/protocol/http/errors";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { isJsonObject } from "#src/database/json";
import {
  eventHeroKillTable,
  eventScoringRevisionTable,
  eventHeroNpcTable,
  eventKillPointTable,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import {
  EventScoringEvidence,
  type CorrectEventAttendance,
} from "#src/contracts/events/schemas";

export const evidenceSchema = Schema.Struct({
  version: Schema.Literal(1),
  isFirst: Schema.Boolean,
  fightNpcId: Schema.optionalKey(Schema.Int),
  activeGuards: Schema.optionalKey(Schema.Array(Schema.Int)),
  verificationFailures: Schema.optionalKey(Schema.Int),
  pendingOnline: Schema.optionalKey(
    Schema.Record(
      Schema.String,
      Schema.Tuple([Schema.Finite, Schema.Finite, Schema.Boolean, Schema.Int]),
    ),
  ),
  maxSimultaneousMaps: Schema.optionalKey(Schema.Int),
  peaks: Schema.optionalKey(
    Schema.Record(Schema.String, Schema.Tuple([Schema.Int, Schema.Int])),
  ),
  confirmations: Schema.optionalKey(
    Schema.Record(Schema.String, EventScoringEvidence),
  ),
  intervals: Schema.Array(
    Schema.Tuple([Schema.Finite, Schema.Finite, Schema.Finite]),
  ),
});

export type Correction = typeof CorrectEventAttendance.Type & {
  killId: string;
  userId: string;
};

function sameInterval(
  previous: readonly (readonly number[])[],
  interval: number[] | null,
) {
  return (
    !interval ||
    (previous.length === 1 &&
      previous[0]?.[1] === interval[1] &&
      previous[0]?.[2] === interval[2])
  );
}

const validateAttendance = Effect.fnUntraced(function* (
  kill: typeof eventHeroKillTable.$inferSelect,
  correction: Correction,
  confirmations: typeof EventScoringEvidence.Type,
  existing: boolean,
) {
  const { memberId } = correction;

  if (!correction.reason.trim())
    return yield* new InvalidRequestError("Reason is required");
  const start = kill.minSpawnTimeAtKill.getTime();

  const end = Math.min(
    kill.killedAt.getTime(),
    kill.maxSpawnTimeAtKill.getTime(),
  );

  const from = correction.from ? Date.parse(correction.from) : null;
  const to = correction.to ? Date.parse(correction.to) : null;

  const hasEvidence =
    correction.evidence && Object.keys(correction.evidence).length > 0;

  const interval =
    from !== null && to !== null ? [memberId, from - start, to - start] : null;

  if (
    (from === null) !== (to === null) ||
    (!interval && (!hasEvidence || !existing)) ||
    (from !== null &&
      to !== null &&
      (from < start || to > end || from >= to)) ||
    (hasEvidence && kill.outcome !== "KILL") ||
    (confirmations.winningFight && confirmations.guardedWithoutFight)
  )
    return yield* new InvalidRequestError(
      "Invalid attendance or fight evidence",
    );

  return { interval, from, to };
});

export const correctAttendance = Effect.fn("events.points.correctAttendance")(
  function* (
    database: ApiDatabaseValue,
    guildId: string,
    eventId: string,
    correction: Correction,
  ) {
    const { memberId, killId, userId, reason } = correction;

    const [row] = yield* database
      .select({
        kill: eventHeroKillTable,
        revision: eventScoringRevisionTable.config,
      })
      .from(eventHeroKillTable)
      .innerJoin(
        eventHeroNpcTable,
        eq(eventHeroNpcTable.id, eventHeroKillTable.heroNpcId),
      )
      .leftJoin(
        eventScoringRevisionTable,
        and(
          eq(eventScoringRevisionTable.eventId, eventId),
          eq(
            eventScoringRevisionTable.id,
            eventHeroKillTable.scoringRevisionId,
          ),
        ),
      )
      .innerJoin(
        memberTable,
        and(
          eq(memberTable.id, memberId),
          eq(memberTable.guildId, guildId),
          eq(memberTable.active, true),
        ),
      )
      .where(
        and(
          eq(eventHeroKillTable.id, killId),
          eq(eventHeroNpcTable.eventId, eventId),
        ),
      )
      .for("update", { of: eventHeroKillTable });

    if (!row)
      return yield* new ResourceNotFoundError("Window or member not found");
    const { kill } = row;
    const evidence = kill.scoringEvidence;

    if (!isJsonObject(evidence) || !Schema.is(evidenceSchema)(evidence))
      return yield* new ResourceConflictError({
        code: "EVENT_MISSING_EVIDENCE",
      });
    const config = row.revision ? decodeScoringConfig(row.revision) : undefined;
    const previous = evidence.intervals.filter(([id]) => id === memberId);
    const previousEvidence = evidence.confirmations?.[memberId] ?? {};
    const confirmations = { ...previousEvidence, ...correction.evidence };

    const { interval, from, to } = yield* validateAttendance(
      kill,
      correction,
      confirmations,
      previous.length > 0,
    );

    const pendingOnline = evidence.pendingOnline && {
      ...evidence.pendingOnline,
    };

    const manualConfirmation =
      interval && pendingOnline?.[memberId] !== undefined;

    if (
      !manualConfirmation &&
      sameInterval(previous, interval) &&
      EVENT_SCORING_EVIDENCE_FACTORS.every(
        (key) => confirmations[key] === previousEvidence[key],
      )
    )
      return config;
    const now = new Date(yield* Clock.currentTimeMillis);
    const changes = evidence["corrections"];

    if (manualConfirmation && pendingOnline) delete pendingOnline[memberId];

    const updated = {
      ...evidence,
      ...(pendingOnline && { pendingOnline }),
      confirmations: { ...evidence.confirmations, [memberId]: confirmations },
      intervals: interval
        ? [...evidence.intervals.filter(([id]) => id !== memberId), interval]
        : evidence.intervals.map(([id, a, b]) => [id, a, b]),
      corrections: [
        ...(Array.isArray(changes) ? changes : []),
        {
          memberId,
          previous,
          previousEvidence,
          confirmations,
          from,
          to,
          reason: reason.trim(),
          userId,
          at: now.toISOString(),
        },
      ],
    };

    yield* database
      .update(eventHeroKillTable)
      .set({ scoringEvidence: updated })
      .where(eq(eventHeroKillTable.id, killId));

    if (!interval) return config;
    yield* database
      .insert(eventKillPointTable)
      .values({
        id: Bun.randomUUIDv7(),
        memberId,
        killId,
        basePoints: 0,
        points: 0,
        timeOnMapSeconds: 0,
        wasPresent: false,
        afkPercentage: 0,
        confirmedAt: now,
      })
      .onConflictDoUpdate({
        target: [eventKillPointTable.killId, eventKillPointTable.memberId],
        set: { confirmedAt: now, confirmationDeadlineAt: null },
      });

    return config;
  },
);
