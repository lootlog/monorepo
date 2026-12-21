import type { ScoringConfig } from "./event-scoring-revision.js";
import { invalidateEventCache } from "#src/events/catalog/event-read-cache.service";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";

import type { RedisService } from "#src/redis/redis.service";
import { correctAttendance, type Correction } from "./event-attendance.js";
import type { RecalculationQuery } from "#src/contracts/events/schemas";
import {
  getEffectiveCapabilities,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import { canViewEventHero } from "@lootlog/domain/event-hero-visibility";
import { and, eq } from "drizzle-orm";
import {
  eventHeroNpcTable,
  eventHeroKillTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import {
  InvalidRequestError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";

type Request = typeof RecalculationQuery.Type;

type Caller = {
  guild: { id: string };
  accessPolicy: AccessPolicy;
  roles: ReadonlyArray<{
    lvlRangeFrom: number | null;
    lvlRangeTo: number | null;
  }>;
};

export type Changes = Array<{
  memberId: number;
  before: number;
  after: number;
}>;

export type Scope = Request & {
  killId?: string;
  correct?: Effect.Effect<ScoringConfig | undefined, unknown>;
};

export const makeEventPointRecalculation = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "invalidateScopes">,
  points: {
    recalculate: (
      eventId: string,
      base: number,
      scope: Scope,
    ) => Effect.Effect<{ previewId: string; changes: Changes }, unknown>;
  },
) =>
  Effect.fn("recalculateEventPoints")(function* (
    caller: Caller,
    eventId: string,
    query: Request,
    correction?: Correction,
  ) {
    const guildId = caller.guild.id;

    const targets = yield* database
      .select({
        id: eventHeroNpcTable.id,
        npcLvl: eventHeroNpcTable.npcLvl,
        base: eventTable.basePointsPerKill,
      })
      .from(eventHeroNpcTable)
      .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
      .where(
        and(
          eq(eventTable.guildId, guildId),
          eq(eventTable.id, eventId),
          query.heroId ? eq(eventHeroNpcTable.id, query.heroId) : undefined,
          correction
            ? eq(
                eventHeroNpcTable.id,
                database
                  .select({ id: eventHeroKillTable.heroNpcId })
                  .from(eventHeroKillTable)
                  .where(eq(eventHeroKillTable.id, correction.killId)),
              )
            : undefined,
        ),
      );

    const permissions = getEffectiveCapabilities(caller.accessPolicy);
    const target = targets[0];

    if (
      !target ||
      !targets.every((hero) =>
        canViewEventHero(hero, caller.roles, permissions),
      )
    )
      return yield* new ResourceNotFoundError("Target not found");

    if (
      query.from &&
      query.to &&
      Date.parse(query.from) >= Date.parse(query.to)
    )
      return yield* new InvalidRequestError("Invalid ranking period");

    if (!correction && !query.preview && !query.previewId)
      return yield* new InvalidRequestError("Preview the selected scope first");

    const result = yield* points.recalculate(
      eventId,
      target.base,
      correction
        ? {
            heroId: target.id,
            killId: correction.killId,
            correct: correctAttendance(database, guildId, eventId, correction),
          }
        : query,
    );

    if (!query.preview)
      yield* invalidateEventCache(
        redis,
        guildId,
        eventId,
        "Failed to invalidate event cache",
      );

    if (query.preview) return { success: true as const, ...result };

    return { success: true as const };
  });

export type EventPointRecalculation = ReturnType<
  typeof makeEventPointRecalculation
>;
