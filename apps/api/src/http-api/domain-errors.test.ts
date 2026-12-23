import { SchemaErrorResponseLive } from "@lootlog/protocol/http/schema-error-response";
import { apiKeyEndpointPolicyLayer } from "@lootlog/protocol/http/api-key-http";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../test/organization-fixtures.js";
import { describe, expect, it } from "bun:test";
import { Effect, FileSystem, Layer, Path } from "effect";
import { Etag, HttpPlatform, HttpRouter } from "effect/http";
import { HttpApiTest } from "effect/http-api";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import { ResourceConflictError } from "@lootlog/protocol/http/errors";
import { EventTimersError } from "#src/events/respawn/event-timers.port";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import { LootlogApi } from "./lootlog-api.js";
import { EventsHandlers } from "./handlers/events/events.handlers.js";
import { EventsAuthorization } from "./handlers/events/events-authorization.js";
import { EventOperations } from "#src/events/events.data-layer";
import { TimersData } from "#src/timers/timers-data";
import {
  TimersHandlers,
  TimersAuthorization,
} from "./handlers/timers/timers.handlers.js";
import { toTimersDataFailure } from "#src/timers/timer-errors";
import {
  NotificationsHandlers,
  NotificationsAuthorization,
} from "./handlers/notifications/notifications.handlers.js";
import { NotificationOperations } from "#src/notifications/notifications.data-layer";

const identity = { userId: "user-1", discordId: "discord-1" };

const platform = Layer.mergeAll(
  Path.layer,
  Etag.layerWeak,
  HttpPlatform.layer,
).pipe(Layer.provideMerge(FileSystem.layerNoop({})));

const bearer = Layer.succeed(
  BearerSecurityMiddleware,
  BearerSecurityMiddleware.of({
    bearer: (effect) =>
      Effect.provideService(effect, ForwardAuthIdentity, identity),
  }),
);

const testHttpServices = Layer.mergeAll(
  bearer,
  apiKeyEndpointPolicyLayer("main"),
  SchemaErrorResponseLive,
);

const unexpected = () => Effect.die("Unexpected operation");

const unusedEvents = {
  history: {
    list: unexpected,
    detail: unexpected,
    timeline: unexpected,
  },
  assignment: {
    clear: unexpected,
    relief: unexpected,
    assignMember: unexpected,
    selfAssignMember: unexpected,
    selfUnassignMember: unexpected,
    addHero: unexpected,
    updateHero: unexpected,
    deleteHero: unexpected,
    addMap: unexpected,
    deleteMap: unexpected,
    getLocations: unexpected,
    setSpots: unexpected,
    createLocation: unexpected,
    updateLocation: unexpected,
    deleteLocation: unexpected,
    reorderLocations: unexpected,
    assignMapToLocation: unexpected,
    unassignMember: unexpected,
  },
  catalog: {
    getStatus: () => Effect.succeed("PUBLISHED" as const),
    hydrateMutation: unexpected,
    getEvents: unexpected,
    getEvent: unexpected,
    getEventMaps: unexpected,
    getAnalytics: unexpected,
    listLoots: unexpected,
    listEventAudit: unexpected,
    getEventActivityReport: unexpected,
    listEventWindowHistory: unexpected,
    createEvent: unexpected,
    deleteEvent: unexpected,
    recalculatePoints: unexpected,
    updateEvent: unexpected,
  },
  monitoring: {
    listMapVisits: unexpected,
    getHeroCoverageGaps: unexpected,
    getMapCoverageGaps: unexpected,
    getActiveGapForMap: unexpected,
    getActiveGapsForHero: unexpected,
    getHeroPresenceStats: unexpected,
    getHeroRespawnConfig: unexpected,
    resetRespawnWindow: unexpected,
    closeRespawnWindow: unexpected,
    openRespawnWindow: unexpected,
  },
  pins: {
    listPinnedEvents: unexpected,
    pinEvent: unexpected,
    unpinEvent: unexpected,
  },
  ranking: {
    getPendingParticipationConfirmations: unexpected,
    acknowledgeExpiredParticipationConfirmations: unexpected,
    confirmParticipationForKill: unexpected,
    getRanking: unexpected,
    updateRankingPoints: unexpected,
    getEventHeroTimers: unexpected,
    getEventHeroStats: unexpected,
    updateKillPoint: unexpected,
  },
} satisfies EventOperations["Service"];

const unusedNotifications = {
  guildTargets: {
    available: unexpected,
    create: unexpected,
    list: unexpected,
    remove: unexpected,
    removeChannel: unexpected,
    update: unexpected,
  },
  userTargets: {
    create: unexpected,
    list: unexpected,
    remove: unexpected,
    triggerTest: unexpected,
    update: unexpected,
  },
  jobOperations: {
    cancelGuild: unexpected,
    listGuild: unexpected,
    listUser: unexpected,
  },
  rules: {
    createGuild: unexpected,
    createUser: unexpected,
    deleteGuild: unexpected,
    deleteUser: unexpected,
    listGuild: unexpected,
    listUser: unexpected,
    rebuildGuildJobs: unexpected,
    testGuild: unexpected,
    updateGuild: unexpected,
    updateUser: unexpected,
  },
  watchedItems: {
    create: unexpected,
    list: unexpected,
    quickAdd: unexpected,
    remove: unexpected,
  },
} satisfies NotificationOperations["Service"];

const unusedTimers = {
  getAll: unexpected,
  getRecentHistory: unexpected,
  getGuildTimers: unexpected,
  getGuildHeroTimers: unexpected,
  searchNpcs: unexpected,
  createAuto: unexpected,
  reset: unexpected,
  delete: unexpected,
  getHistory: unexpected,
  restore: unexpected,
  createManual: unexpected,
} satisfies TimersData["Service"];

describe("domain errors across the HTTP boundary", () => {
  it.each([
    {
      code: "USER_DM_TEST_TRIGGER_LIMIT_REACHED",
      details: {
        limit: 3,
        windowSeconds: 3600,
        nextAvailableAt: "2026-09-05T15:00:00Z",
      },
    },
    { code: "USER_DISCORD_DM_TARGET_MUST_BE_ACTIVE_AND_CAN_SEND" },
  ])("preserves notification conflict $code", async (body) => {
    const result = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const client = yield* HttpApiTest.groups(LootlogApi, [
            "notifications",
          ]).pipe(
            Effect.provide(
              Layer.provideMerge(NotificationsHandlers, testHttpServices),
            ),
          );

          const response = yield* client.triggerUserTargetTest({
            params: { targetId: 1 },
            responseMode: "response-only",
          });

          return { status: response.status, text: yield* response.text };
        }),
      ).pipe(
        Effect.provideService(
          NotificationsAuthorization,
          NotificationsAuthorization.of({
            requireCaller: Effect.succeed(identity),
            requireGuild: () =>
              Effect.die("unexpected organization authorization"),
          }),
        ),
        Effect.provideService(NotificationOperations, {
          ...unusedNotifications,
          userTargets: {
            ...unusedNotifications.userTargets,
            triggerTest: () => Effect.fail(new ResourceConflictError(body)),
          },
        }),
        Effect.provide(platform),
      ),
    );

    expect(result.status).toBe(409);
    expect(JSON.parse(result.text)).toEqual(body);
  });

  it("keeps a timer lock race a conflict through the event endpoint", async () => {
    const body = { code: "TIMER_RACE_CONDITION" };

    const result = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const client = yield* HttpApiTest.groups(LootlogApi, ["events"]).pipe(
            Effect.provide(
              Layer.provideMerge(EventsHandlers, testHttpServices),
            ),
          );

          const response = yield* client.closeRespawnWindow({
            params: {
              guildId: "guild-1",
              eventId: "event-1",
              heroId: "hero-1",
            },
            payload: {},
            responseMode: "response-only",
          });

          return { status: response.status, text: yield* response.text };
        }),
      ).pipe(
        Effect.provideService(
          EventsAuthorization,
          EventsAuthorization.of({
            requireGuild: () =>
              Effect.succeed({
                ...identity,
                guild: createGuildFixture(),
                member: createMemberFixture(),
                roles: [],
                accessPolicy: createAccessPolicy({ capabilities: [] }),
              }),
          }),
        ),
        Effect.provideService(EventOperations, {
          ...unusedEvents,
          monitoring: {
            ...unusedEvents.monitoring,
            closeRespawnWindow: () =>
              Effect.fail(
                new EventTimersError({
                  operation: "eventTimers.closeRespawn",
                  cause: new ResourceConflictError(body),
                }),
              ),
          },
        }),
        Effect.provide(platform),
      ),
    );

    expect(result.status).toBe(409);
    expect(JSON.parse(result.text)).toEqual(body);
  });
  it("preserves the reason when restoring a timer conflicts", async () => {
    const body = { code: "EXISTING_TIMER" };
    const failure = toTimersDataFailure(new ResourceConflictError(body));

    const services = Layer.mergeAll(
      Layer.succeed(TimersAuthorization, {
        identity: Effect.succeed(identity),
        requireGuild: () =>
          Effect.succeed({
            ...identity,
            guild: createGuildFixture(),
            roles: [],
            accessPolicy: createAccessPolicy({ capabilities: [] }),
          }),
      }),
      Layer.succeed(TimersData, {
        ...unusedTimers,
        restore: () => Effect.fail(failure),
      }),
    );

    const result = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const client = yield* HttpApiTest.groups(LootlogApi, ["timers"]).pipe(
            Effect.provide(
              Layer.provideMerge(
                TimersHandlers.pipe(HttpRouter.provideRequest(services)),
                testHttpServices,
              ),
            ),
          );

          const response = yield* client.restoreTimerFromHistory({
            params: { guildId: "guild-1", historyEntryId: "1" },
            responseMode: "response-only",
          });

          return { status: response.status, text: yield* response.text };
        }),
      ).pipe(Effect.provide([services, platform])),
    );

    expect(result.status).toBe(409);
    expect(JSON.parse(result.text)).toEqual(body);
  });
});
