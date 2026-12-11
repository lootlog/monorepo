import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import {
  type ReauthenticationRequired,
  reauthenticationRequiredResponse,
} from "@lootlog/protocol/http/errors";
import {
  type TimersIdentity,
  type TimersGuildAccess,
  TimersData,
} from "#src/timers/timers-data";
import {
  pathString,
  statusCodeResponse,
} from "#src/shared/http/handler-response";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Context, Effect, Schema } from "effect";

import { applicationErrorResponse } from "../../application-error-response.js";
import { HttpApiBuilder } from "effect/http-api";
import {
  decodeTimerResponse,
  decodeTimersResponse,
  decodeTimerHistoryResponse,
  decodeTimerNpcSearchResponse,
  decodeCreateAutoTimerResponse,
} from "#src/timers/timer-response.schema";

import { AccessRequirement } from "@lootlog/domain/access-policy";
import {
  Capability,
  type Capability as PermissionValue,
} from "@lootlog/schema/permissions";

import { LootlogApi } from "../../lootlog-api.js";
import type {
  CreateManualTimerRequest,
  CreateAutoTimerRequest,
  ResetTimerRequest,
  TimerNpcSearchQuery,
} from "#src/contracts/timers/schemas";

import {
  type TimersDataFailure,
  TimersInfrastructureError,
  type TimersNotFound,
} from "#src/timers/timer-errors";

export class TimersAccessDenied extends TaggedErrorClass<
  TimersAccessDenied,
  { readonly brand: unique symbol }
>()("TimersAccessDenied", {
  status: Schema.Literals([401, 403]),
  code: Schema.String,
}) {}

export class TimersAuthorization extends Context.Service<
  TimersAuthorization,
  {
    readonly identity: Effect.Effect<
      TimersIdentity,
      TimersAccessDenied,
      ForwardAuthIdentity
    >;
    readonly requireGuild: (options: {
      readonly guildId: string;
      readonly anyOf: ReadonlyArray<PermissionValue>;
    }) => Effect.Effect<
      TimersGuildAccess,
      TimersAccessDenied | TimersNotFound | ReauthenticationRequired,
      ForwardAuthIdentity
    >;
  }
>()("@lootlog/api/http-api/timers/authorization") {}

const identity = Effect.flatMap(
  TimersAuthorization,
  (service) => service.identity,
);

const requireGuild = (guildId: string, anyOf: ReadonlyArray<PermissionValue>) =>
  Effect.flatMap(TimersAuthorization, (service) =>
    service.requireGuild({ guildId, anyOf }),
  );

const data = <A>(
  operation: (
    service: TimersData["Service"],
  ) => Effect.Effect<A, TimersDataFailure>,
) => Effect.flatMap(TimersData, operation);

const mapResponseError = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  effect.pipe(
    Effect.mapError((cause) => new TimersInfrastructureError({ cause })),
  );

type TimersHttpFailure =
  | TimersAccessDenied
  | TimersDataFailure
  | ReauthenticationRequired;

const toHttpResponse = <A, R>(effect: Effect.Effect<A, TimersHttpFailure, R>) =>
  Effect.catchTags(effect, {
    ApplicationError: applicationErrorResponse,
    TimersAccessDenied: statusCodeResponse,
    ReauthenticationRequired: reauthenticationRequiredResponse,
    TimersInfrastructureError: (error) => Effect.die(error.cause),
    TimersNotFound: statusCodeResponse,
  });

export const getAllTimers = Effect.fn("getAllTimers")(function* (
  world?: string,
) {
  const current = yield* identity;
  const value = yield* data((service) => service.getAll(current, world));

  return yield* mapResponseError(decodeTimersResponse(value));
});

export const getRecentTimerHistory = Effect.fn("getRecentTimerHistory")(
  function* (guildId: string, world: string, limit?: number) {
    const access = yield* requireGuild(guildId, [
      Capability.LOOTLOG_TIMERS_READ,
    ]);

    const value = yield* data((service) =>
      service.getRecentHistory(access, world, limit),
    );

    return yield* mapResponseError(decodeTimerHistoryResponse(value));
  },
);

export const getGuildTimers = Effect.fn("getGuildTimers")(function* (
  guildId: string,
  world?: string,
) {
  const access = yield* requireGuild(guildId, [Capability.LOOTLOG_TIMERS_READ]);
  const value = yield* data((service) => service.getGuildTimers(access, world));

  return yield* mapResponseError(decodeTimersResponse(value));
});

const getGuildHeroTimers = Effect.fn("getGuildHeroTimers")(function* (
  guildId: string,
  world: string,
) {
  const access = yield* requireGuild(guildId, [Capability.LOOTLOG_TIMERS_READ]);

  const value = yield* data((service) =>
    service.getGuildHeroTimers(access, world),
  );

  return yield* mapResponseError(decodeTimersResponse(value));
});

export const searchTimerNpcs = Effect.fn("searchTimerNpcs")(function* (
  guildId: string,
  query: TimerNpcSearchQuery,
) {
  const access = yield* requireGuild(guildId, [Capability.LOOTLOG_TIMERS_READ]);
  const value = yield* data((service) => service.searchNpcs(access, query));

  return yield* mapResponseError(decodeTimerNpcSearchResponse(value));
});

const createAutoTimer = Effect.fn("createAutoTimer")(function* (
  payload: CreateAutoTimerRequest,
) {
  const current = yield* identity;
  const value = yield* data((service) => service.createAuto(current, payload));

  return yield* mapResponseError(decodeCreateAutoTimerResponse(value));
});

export const resetGuildTimer = Effect.fn("resetGuildTimer")(function* (
  guildId: string,
  timerIdentifier: string,
  payload: ResetTimerRequest,
) {
  const access = yield* requireGuild(guildId, AccessRequirement.RESET_TIMERS);

  const value = yield* data((service) =>
    service.reset(access, timerIdentifier, payload),
  );

  return yield* mapResponseError(decodeTimerResponse(value));
});

export const deleteGuildTimer = Effect.fn("deleteGuildTimer")(function* (
  guildId: string,
  timerIdentifier: string,
  world?: string,
) {
  const access = yield* requireGuild(guildId, AccessRequirement.DELETE_TIMERS);
  yield* data((service) => service.delete(access, timerIdentifier, world));
});

export const getGuildTimerHistory = Effect.fn("getGuildTimerHistory")(
  function* (
    guildId: string,
    world: string,
    timerIdentifier: string,
    limit?: number,
  ) {
    const access = yield* requireGuild(guildId, [
      Capability.LOOTLOG_TIMERS_READ,
    ]);

    const value = yield* data((service) =>
      service.getHistory(access, world, timerIdentifier, limit),
    );

    return yield* mapResponseError(decodeTimerHistoryResponse(value));
  },
);

export const restoreGuildTimer = Effect.fn("restoreGuildTimer")(function* (
  guildId: string,
  historyEntryId: number,
) {
  const access = yield* requireGuild(guildId, [
    Capability.LOOTLOG_TIMERS_WRITE,
  ]);

  const value = yield* data((service) =>
    service.restore(access, historyEntryId),
  );

  return yield* mapResponseError(decodeTimerResponse(value));
});

export const createManualGuildTimer = Effect.fn("createManualGuildTimer")(
  function* (guildId: string, payload: CreateManualTimerRequest) {
    const access = yield* requireGuild(guildId, [
      Capability.LOOTLOG_TIMERS_WRITE,
    ]);

    const value = yield* data((service) =>
      service.createManual(access, payload),
    );

    return yield* mapResponseError(decodeTimerResponse(value));
  },
);

export const TimersHandlers = HttpApiBuilder.group(
  LootlogApi,
  "timers",
  (handlers) =>
    handlers
      .handle("TimersControllerGetAllTimers", ({ query }) =>
        toHttpResponse(getAllTimers(query.world)),
      )
      .handle("TimersControllerGetRecentTimerHistory", ({ query }) =>
        toHttpResponse(
          getRecentTimerHistory(query.guildId, query.world, query.limit),
        ),
      )
      .handle("TimersControllerGetTimers", ({ params, query }) =>
        toHttpResponse(
          Effect.flatMap(pathString(params.guildId, "guildId"), (guildId) =>
            getGuildTimers(guildId, query.world),
          ),
        ),
      )
      .handle("TimersControllerGetHeroTimers", ({ params, query }) =>
        toHttpResponse(getGuildHeroTimers(params.guildId, query.world)),
      )
      .handle("TimersControllerSearchNpcsWithTimerData", ({ params, query }) =>
        toHttpResponse(searchTimerNpcs(params.guildId, query)),
      )
      .handle("TimersControllerCreateAutoTimer", ({ payload }) =>
        toHttpResponse(createAutoTimer(payload)),
      )
      .handle("TimersControllerResetTimer", ({ params, payload }) =>
        toHttpResponse(
          resetGuildTimer(params.guildId, params.timerIdentifier, payload),
        ),
      )
      .handle("TimersControllerDeleteTimer", ({ params, query }) =>
        toHttpResponse(
          deleteGuildTimer(params.guildId, params.timerIdentifier, query.world),
        ),
      )
      .handle("TimersControllerGetTimerHistory", ({ params, query }) =>
        toHttpResponse(
          getGuildTimerHistory(
            params.guildId,
            query.world,
            params.timerIdentifier,
            query.limit,
          ),
        ),
      )
      .handle("TimersControllerRestoreTimerFromHistory", ({ params }) =>
        toHttpResponse(
          restoreGuildTimer(
            params.guildId,
            Number.parseInt(params.historyEntryId, 10),
          ),
        ),
      )
      .handle("TimersControllerCreateManualTimer", ({ params, payload }) =>
        toHttpResponse(createManualGuildTimer(params.guildId, payload)),
      ),
);
