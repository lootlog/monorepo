import { recordEventAction } from "#src/events/event-audit";
import { insertTargets, invalidTargets } from "./event-target-values.js";
import {
  OperationError,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import { eventReadCacheScope } from "#src/events/catalog/event-read-cache.service";
import { DEFAULT_ADVANCED_EVENT_SCORING_RULES } from "@lootlog/domain/scoring";
import {
  normalizeEventScoringMode,
  normalizeEventScoringRules,
} from "@lootlog/domain/scoring-normalization";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { eventTable } from "#src/database/drizzle/event.schema";
import type { RedisService } from "#src/redis/redis.service";
import { InvalidRequestError } from "@lootlog/protocol/http/errors";
import type { CreateEventRequest } from "#src/contracts/events/schemas";
import { attachComputedEventActive } from "#src/events/monitoring/event-activity";

export const makeEventCreation =
  (
    database: Pick<typeof ApiDatabase.Service, "transaction">,
    redis: Pick<RedisService, "invalidateScopes">,
    onEventCreated?: (event: {
      readonly id: string;
      readonly guildId: string;
      readonly name: string;
      readonly world: string;
      readonly startsAt: Date | null;
      readonly endsAt: Date | null;
    }) => Effect.Effect<void>,
  ) =>
  (data: CreateEventRequest, guild: { id: string }) => {
    const normalized = Effect.try({
      try: () => {
        const {
          signupOpensAt,
          startsAt,
          endsAt,
          heroNpcs,
          world,
          scoringMode,
          scoringRules,
          rulebookMarkdown,
          ...eventData
        } = data;

        const startDate = startsAt ? new Date(startsAt) : new Date();
        const endDate = endsAt ? new Date(endsAt) : null;

        if (endDate && endDate <= startDate) {
          throw new InvalidRequestError("End date must be after start date");
        }

        const normalizedScoringMode = normalizeEventScoringMode(scoringMode);
        const trimmedRulebook = rulebookMarkdown?.trim();

        return {
          eventData: {
            ...eventData,
            signupOpensAt: signupOpensAt ? new Date(signupOpensAt) : null,
          },
          startDate,
          endDate,
          heroNpcs: heroNpcs ?? [],
          world,
          scoringMode: normalizedScoringMode,
          scoringRules:
            normalizedScoringMode === "ADVANCED"
              ? normalizeEventScoringRules(
                  scoringRules ?? DEFAULT_ADVANCED_EVENT_SCORING_RULES,
                )
              : null,
          rulebookMarkdown:
            trimmedRulebook && trimmedRulebook.length > 0
              ? trimmedRulebook
              : null,
        };
      },
      catch: (cause) =>
        cause instanceof InvalidRequestError
          ? cause
          : new OperationError({
              operation: "events.create.normalize",
              cause,
            }),
    });

    return Effect.gen(function* () {
      const input = yield* normalized;
      const invalid = invalidTargets(input.heroNpcs);

      if (invalid) return yield* invalid;
      const eventId = Bun.randomUUIDv7();

      const created = yield* database
        .transaction((transaction) =>
          Effect.gen(function* () {
            const eventRows = yield* transaction
              .insert(eventTable)
              .values({
                ...input.eventData,
                id: eventId,
                guildId: guild.id,
                world: input.world,
                startsAt: input.startDate,
                endsAt: input.endDate,
                scoringMode: input.scoringMode,
                scoringRules: input.scoringRules,
                rulebookMarkdown: input.rulebookMarkdown,
                updatedAt: new Date(yield* Clock.currentTimeMillis),
              })
              .returning();

            const event = eventRows[0];

            if (!event) {
              return yield* new OperationError({
                operation: "events.create.insert",
                cause: new Error("Event was not returned"),
              });
            }

            const heroes = yield* insertTargets(
              transaction,
              eventId,
              input.heroNpcs,
              event.updatedAt,
            );

            yield* recordEventAction(transaction, { eventId });

            return { ...event, heroNpcs: heroes };
          }),
        )
        .pipe(
          Effect.mapError((cause) =>
            cause instanceof OperationError ||
            cause instanceof InvalidRequestError
              ? cause
              : new OperationError({
                  operation: "events.create.transaction",
                  cause,
                }),
          ),
          withAdapterSpan("events.create.transaction", "events.drizzle"),
        );

      yield* redis
        .invalidateScopes(eventReadCacheScope(guild.id))
        .pipe(
          Effect.catch((error) =>
            Effect.logWarning("Failed to invalidate event read cache", error),
          ),
        );

      if (onEventCreated && created.status === "PUBLISHED") {
        yield* onEventCreated({
          id: created.id,
          guildId: guild.id,
          name: created.name,
          world: created.world,
          startsAt: created.startsAt,
          endsAt: created.endsAt,
        }).pipe(
          Effect.catchCause((cause) =>
            Effect.logWarning("Failed to run onEventCreated hook", cause),
          ),
        );
      }

      return attachComputedEventActive(
        created,
        new Date(yield* Clock.currentTimeMillis),
      );
    }).pipe(Effect.withSpan("createEvent"));
  };

export type EventCreation = ReturnType<typeof makeEventCreation>;
