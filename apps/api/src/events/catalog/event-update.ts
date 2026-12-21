import { recordEventAction } from "#src/events/event-audit";
import {
  applyEventScoring,
  snapshotOpenWindows,
} from "../kills/event-scoring-revision.js";
import { insertTargets, invalidTargets } from "./event-target-values.js";
import {
  OperationError,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import {
  getEffectiveCapabilities,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import {
  canViewEventHero,
  filterHeroesByLevel,
} from "@lootlog/domain/event-hero-visibility";
import { invalidateEventCache } from "#src/events/catalog/event-read-cache.service";
import {
  DEFAULT_ADVANCED_EVENT_SCORING_RULES,
  type EventScoringMode,
} from "@lootlog/domain/scoring";
import {
  normalizeEventScoringMode,
  normalizeEventScoringRules,
} from "@lootlog/domain/scoring-normalization";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventMapCoverageGapTable,
  eventMapTable,
  eventTable,
  userPinnedEventTable,
} from "#src/database/drizzle/event.schema";
import type { roleTable } from "#src/database/drizzle/organization.schema";
import type { RedisService } from "#src/redis/redis.service";
import {
  InvalidRequestError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import type { UpdateEventRequest } from "#src/contracts/events/schemas";
import type { EventsCatalogRead } from "#src/events/catalog/events-catalog-read";
import {
  attachComputedEventActive,
  isEventActiveAt,
} from "#src/events/monitoring/event-activity";

const hasScoringChanges = (update: UpdateEventRequest) =>
  update.scoringMode !== undefined || update.scoringRules !== undefined;

const invalidActivation = (update: UpdateEventRequest) =>
  Boolean(update.applyScoringToWindowIds && !hasScoringChanges(update));

type ExistingHero = Pick<
  typeof eventHeroNpcTable.$inferSelect,
  "id" | "npcId" | "npcName"
>;

type ExistingMap = Pick<
  typeof eventMapTable.$inferSelect,
  "id" | "heroNpcId" | "mapId" | "mapName"
>;

const invalidSchedule = (start: Date | null, end: Date | null) =>
  start && end && end <= start;

type HeroDefinition = NonNullable<UpdateEventRequest["heroNpcs"]>[number];

type HeroListChanges = {
  heroNpcIds: Array<{ id: string; npcId: number }>;
  mapNames: Array<{ id: string; mapName: string }>;
  newHeroes: HeroDefinition[];
  newMaps: Array<{ heroNpcId: string; mapId: number; mapName: string }>;
};

const specifiesLayout = (hero: HeroDefinition) =>
  hero.locations !== undefined ||
  hero.maps.some(
    (map) => map.locationName !== undefined || map.spotOverrides !== undefined,
  );

const planHeroListUpdate = (
  existingHeroes: ReadonlyArray<ExistingHero>,
  existingMaps: ReadonlyArray<ExistingMap>,
  requested: ReadonlyArray<HeroDefinition>,
): HeroListChanges | InvalidRequestError => {
  const requestedByName = new Map(
    requested.map((hero) => [hero.npcName, hero]),
  );

  const changes: HeroListChanges = {
    heroNpcIds: [],
    mapNames: [],
    newHeroes: [],
    newMaps: [],
  };

  for (const hero of existingHeroes) {
    const requestedHero = requestedByName.get(hero.npcName);

    if (!requestedHero) {
      return new InvalidRequestError(
        "heroNpcs must list every existing hero; delete a hero through its own endpoint",
      );
    }

    if (specifiesLayout(requestedHero)) {
      return new InvalidRequestError(
        "Use the location and checkpoint endpoints for existing published targets",
      );
    }

    if (
      requestedHero.npcId !== undefined &&
      requestedHero.npcId !== hero.npcId
    ) {
      changes.heroNpcIds.push({ id: hero.id, npcId: requestedHero.npcId });
    }

    const requestedMaps = new Map(
      requestedHero.maps.map((map) => [map.mapId, map]),
    );

    const heroMaps = existingMaps.filter((map) => map.heroNpcId === hero.id);

    for (const map of heroMaps) {
      const requestedMap = requestedMaps.get(map.mapId);

      if (!requestedMap) {
        return new InvalidRequestError(
          "heroNpcs must list every existing map; delete a map through its own endpoint",
        );
      }

      if (requestedMap.mapName !== map.mapName) {
        changes.mapNames.push({ id: map.id, mapName: requestedMap.mapName });
      }

      requestedMaps.delete(map.mapId);
    }

    for (const { mapId, mapName } of requestedMaps.values()) {
      changes.newMaps.push({ heroNpcId: hero.id, mapId, mapName });
    }

    requestedByName.delete(hero.npcName);
  }

  changes.newHeroes = [...requestedByName.values()];

  return changes;
};

const updatedDate = (value: string | null | undefined, current: Date | null) =>
  value === undefined ? current : value ? new Date(value) : null;

const updatedScoring = (
  currentRules: (typeof eventTable.$inferSelect)["scoringRules"],
  currentMode: (typeof eventTable.$inferSelect)["scoringMode"],
  requestedMode: EventScoringMode | undefined,
  requestedRules: UpdateEventRequest["scoringRules"],
) => {
  const mode = normalizeEventScoringMode(
    requestedMode ?? normalizeEventScoringMode(currentMode),
  );

  const rules =
    requestedMode === undefined && requestedRules === undefined
      ? undefined
      : mode === "ADVANCED"
        ? normalizeEventScoringRules(
            requestedRules ??
              currentRules ??
              DEFAULT_ADVANCED_EVENT_SCORING_RULES,
          )
        : null;

  return { mode, rules };
};

export const makeEventUpdate =
  (
    database: typeof ApiDatabase.Service,
    redis: Pick<RedisService, "invalidateScopes">,
    catalogRead: Pick<EventsCatalogRead, "hydrateMutation">,
  ) =>
  (
    guild: { id: string },
    eventId: string,
    data: UpdateEventRequest,
    roles: Array<typeof roleTable.$inferSelect>,
    accessPolicy: AccessPolicy,
  ) =>
    Effect.gen(function* () {
      const rows = yield* database
        .select()
        .from(eventTable)
        .where(
          and(eq(eventTable.id, eventId), eq(eventTable.guildId, guild.id)),
        )
        .limit(1)
        .pipe(
          Effect.mapError(
            (cause) =>
              new OperationError({ operation: "events.update.find", cause }),
          ),
        );

      const event = rows[0];

      if (!event) {
        return yield* new ResourceNotFoundError("Event not found");
      }

      const {
        applyScoringToWindowIds,
        expectedUpdatedAt,
        signupOpensAt,
        heroNpcs,
        startsAt,
        endsAt,
        assignmentTimeoutMinutes,
        participationConfirmationMinutes,
        basePointsPerKill,
        scoringMode,
        scoringRules,
        rulebookMarkdown,
        ...updateData
      } = data;

      const invalid = invalidTargets(heroNpcs);

      if (invalid) return yield* invalid;

      if (event.status !== "DRAFT" && updateData.status === "DRAFT")
        return yield* new InvalidRequestError(
          "Published events cannot become drafts",
        );
      const nextStart = updatedDate(startsAt, event.startsAt);
      const nextEnd = updatedDate(endsAt, event.endsAt);

      if (invalidSchedule(nextStart, nextEnd)) {
        return yield* new InvalidRequestError(
          "End date must be after start date",
        );
      }

      const scoring = updatedScoring(
        event.scoringRules,
        event.scoringMode,
        scoringMode,
        scoringRules,
      );

      if (invalidActivation(data))
        return yield* new InvalidRequestError("Scoring changes are required.");
      const referenceTime = new Date(yield* Clock.currentTimeMillis);

      const clearPins =
        !isEventActiveAt(event, referenceTime) ||
        !isEventActiveAt(
          {
            ...event,
            status: data.status ?? event.status,
            startsAt: nextStart,
            endsAt: nextEnd,
          },
          referenceTime,
        );

      const patch = {
        ...updateData,
        ...(signupOpensAt !== undefined && {
          signupOpensAt: signupOpensAt ? new Date(signupOpensAt) : null,
        }),
        ...(startsAt !== undefined && { startsAt: nextStart }),
        ...(endsAt !== undefined && { endsAt: nextEnd }),
        ...(assignmentTimeoutMinutes !== undefined && {
          assignmentTimeoutMinutes,
        }),
        ...(participationConfirmationMinutes !== undefined && {
          participationConfirmationMinutes,
        }),
        ...(basePointsPerKill !== undefined && { basePointsPerKill }),
        ...(scoringMode !== undefined && { scoringMode: scoring.mode }),
        ...(scoring.rules !== undefined && {
          scoringRules: scoring.rules,
        }),
        ...(rulebookMarkdown !== undefined && {
          rulebookMarkdown: rulebookMarkdown.trim() || null,
        }),
        updatedAt: new Date(
          Math.max(referenceTime.getTime(), event.updatedAt.getTime() + 1),
        ),
      };

      yield* database
        .transaction((transaction) =>
          Effect.gen(function* () {
            const [locked] = yield* transaction
              .select({ updatedAt: eventTable.updatedAt })
              .from(eventTable)
              .where(
                and(
                  eq(eventTable.guildId, guild.id),
                  eq(eventTable.id, eventId),
                ),
              )
              .for("update");

            if (
              !locked ||
              locked.updatedAt.getTime() !== event.updatedAt.getTime() ||
              (expectedUpdatedAt &&
                new Date(expectedUpdatedAt).getTime() !==
                  locked.updatedAt.getTime())
            )
              return yield* new InvalidRequestError(
                "Event changed. Refresh before editing.",
              );

            if (hasScoringChanges(data) || basePointsPerKill !== undefined)
              yield* snapshotOpenWindows(transaction, eventId);

            if (applyScoringToWindowIds) {
              const capabilities = getEffectiveCapabilities(accessPolicy);

              if (
                !(yield* applyEventScoring(
                  transaction,
                  eventId,
                  applyScoringToWindowIds,
                  { ...event, ...patch },
                  (npcLvl) => canViewEventHero({ npcLvl }, roles, capabilities),
                ))
              )
                return yield* new InvalidRequestError(
                  "Window changed. Refresh before editing.",
                );
            }

            if (clearPins) {
              yield* transaction
                .delete(userPinnedEventTable)
                .where(eq(userPinnedEventTable.eventId, eventId));
            }

            if (heroNpcs) {
              const existingHeroes = yield* transaction
                .select()
                .from(eventHeroNpcTable)
                .where(
                  and(
                    isNull(eventHeroNpcTable.retiredAt),
                    eq(eventHeroNpcTable.eventId, eventId),
                  ),
                )
                .for("share");

              if (
                filterHeroesByLevel(
                  existingHeroes,
                  roles,
                  getEffectiveCapabilities(accessPolicy),
                ).length !== existingHeroes.length
              ) {
                return yield* new ResourceNotFoundError("Hero not found");
              }

              if (event.status === "DRAFT") {
                yield* transaction
                  .delete(eventHeroNpcTable)
                  .where(eq(eventHeroNpcTable.eventId, eventId));

                yield* insertTargets(
                  transaction,
                  eventId,
                  heroNpcs,
                  referenceTime,
                );
              } else {
                const existingMaps =
                  existingHeroes.length === 0
                    ? []
                    : yield* transaction
                        .select()
                        .from(eventMapTable)
                        .where(
                          and(
                            isNull(eventMapTable.retiredAt),
                            inArray(
                              eventMapTable.heroNpcId,
                              existingHeroes.map((hero) => hero.id),
                            ),
                          ),
                        );

                const changes = planHeroListUpdate(
                  existingHeroes,
                  existingMaps,
                  heroNpcs,
                );

                if (changes instanceof InvalidRequestError) {
                  return yield* changes;
                }

                const now = new Date(yield* Clock.currentTimeMillis);

                for (const { id, npcId } of changes.heroNpcIds) {
                  yield* transaction
                    .update(eventHeroNpcTable)
                    .set({ npcId })
                    .where(eq(eventHeroNpcTable.id, id));
                }

                for (const { id, mapName } of changes.mapNames) {
                  yield* transaction
                    .update(eventMapTable)
                    .set({ mapName, updatedAt: now })
                    .where(eq(eventMapTable.id, id));
                }

                yield* insertTargets(
                  transaction,
                  eventId,
                  changes.newHeroes,
                  now,
                );

                const addedMaps = changes.newMaps.map((map) => ({
                  ...map,
                  id: Bun.randomUUIDv7(),
                  updatedAt: now,
                }));

                if (addedMaps.length)
                  yield* transaction.insert(eventMapTable).values(addedMaps);

                if (addedMaps.length > 0) {
                  yield* transaction.insert(eventMapCoverageGapTable).values(
                    addedMaps.map((map) => ({
                      id: Bun.randomUUIDv7(),
                      mapId: map.id,
                      heroNpcId: map.heroNpcId,
                      gapType: "UNASSIGNED" as const,
                      startedAt: now,
                    })),
                  );
                }
              }
            }

            yield* transaction
              .update(eventTable)
              .set(patch)
              .where(eq(eventTable.id, eventId));
            yield* recordEventAction(transaction);
          }),
        )
        .pipe(
          Effect.mapError((cause) =>
            cause instanceof ResourceNotFoundError ||
            cause instanceof InvalidRequestError
              ? cause
              : new OperationError({
                  operation: "events.update.transaction",
                  cause,
                }),
          ),
          withAdapterSpan("events.update.transaction", "events.drizzle"),
        );

      const updated = yield* catalogRead.hydrateMutation(eventId);
      yield* invalidateEventCache(
        redis,
        guild.id,
        eventId,
        "Failed to invalidate event cache",
      );

      return attachComputedEventActive(
        {
          ...updated,
          heroNpcs: filterHeroesByLevel(
            updated.heroNpcs,
            roles,
            getEffectiveCapabilities(accessPolicy),
          ),
        },
        referenceTime,
      );
    }).pipe(Effect.withSpan("updateEvent"));

export type EventUpdate = ReturnType<typeof makeEventUpdate>;
