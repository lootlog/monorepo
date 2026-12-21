import { EventAuditAction } from "#src/events/event-audit";
import type { EventsCatalogRead } from "#src/events/catalog/events-catalog-read";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { EventTimersError } from "#src/events/respawn/event-timers.port";
import { statusCodeResponse } from "#src/shared/http/handler-response";
import {
  ApplicationError,
  type ReauthenticationRequired,
  reauthenticationRequiredResponse,
} from "@lootlog/protocol/http/errors";
import { Effect, Schema } from "effect";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import type { HttpApiEndpoint } from "effect/http-api";
import { applicationErrorResponse } from "../../application-error-response.js";
import type { LootlogApi } from "../../lootlog-api.js";
import {
  eventRequirements,
  EventsAccessDenied,
  EventsNotFound,
  type AuthorizedEventCaller,
  type EventAuthorizationRequirement,
  type EventsAuthorization,
} from "./events-authorization.js";

type EventEndpoints = typeof LootlogApi.groups.events.endpoints;

type EventEndpointIdentifier = keyof EventEndpoints;

export type EventEndpointHandlers = {
  readonly [Identifier in EventEndpointIdentifier]?: HttpApiEndpoint.Handler<
    EventEndpoints[Identifier],
    HttpApiEndpoint.MiddlewareError<EventEndpoints[Identifier]>,
    HttpApiEndpoint.MiddlewareProvides<EventEndpoints[Identifier]>
  >;
};

class EventsBadRequest extends TaggedErrorClass<
  EventsBadRequest,
  { readonly brand: unique symbol }
>()("EventsBadRequest", { status: Schema.Literal(400), code: Schema.String }) {}

class EventsDataError extends TaggedErrorClass<
  EventsDataError,
  { readonly brand: unique symbol }
>()("EventsDataError", { cause: Schema.Defect() }) {}

type EventsHttpFailure =
  | ApplicationError
  | EventsAccessDenied
  | EventsBadRequest
  | EventsDataError
  | EventsNotFound
  | ReauthenticationRequired;

export const encodeEvent = <S extends Schema.ConstraintEncoder<unknown>>(
  codec: S,
) => Effect.map(Schema.encodeUnknownSync(codec));

export const encodeEventList = <S extends Schema.ConstraintEncoder<unknown>>(
  codec: S,
) => {
  const encode = Schema.encodeUnknownSync(codec);

  return Effect.map((values: readonly unknown[]) =>
    values.map((value) => encode(value)),
  );
};

const operationFailure = (cause: unknown): EventsHttpFailure => {
  if (cause instanceof EventTimersError) return operationFailure(cause.cause);

  if (
    cause instanceof EventsAccessDenied ||
    cause instanceof EventsBadRequest ||
    cause instanceof EventsDataError ||
    cause instanceof EventsNotFound
  ) {
    return cause;
  }

  if (cause instanceof ApplicationError) return cause;

  return new EventsDataError({ cause });
};

const operation = <A>(
  endpoint: EventEndpointIdentifier,
  effect: Effect.Effect<A, unknown>,
) =>
  effect.pipe(
    Effect.mapError(operationFailure),
    withAdapterSpan(endpoint, "events"),
  );

const toHttpResponse = <A, R>(effect: Effect.Effect<A, EventsHttpFailure, R>) =>
  Effect.catchTags(effect, {
    ApplicationError: applicationErrorResponse,
    EventsAccessDenied: statusCodeResponse,
    ReauthenticationRequired: reauthenticationRequiredResponse,
    EventsBadRequest: statusCodeResponse,
    EventsDataError: (error) => Effect.die(error.cause),
    EventsNotFound: statusCodeResponse,
  });

export const eventEndpointBuilders = (
  authorization: EventsAuthorization["Service"],
  getStatus: EventsCatalogRead["getStatus"],
) => {
  const authorized = <A>(
    endpoint: EventEndpointIdentifier,
    requirement: Omit<EventAuthorizationRequirement, "guildId">,
    guildId: string | undefined,
    run: (caller: AuthorizedEventCaller) => Effect.Effect<A, unknown>,
  ) => {
    const caller =
      typeof guildId === "string"
        ? authorization.requireGuild({ guildId, ...requirement })
        : Effect.fail(
            new EventsAccessDenied({
              status: 403,
              code: "ORGANIZATION_SCOPE_REQUIRED",
            }),
          );

    return toHttpResponse(
      Effect.flatMap(caller, (value) => operation(endpoint, run(value))),
    );
  };

  const event = <A>(
    endpoint: EventEndpointIdentifier,
    requirement: Omit<EventAuthorizationRequirement, "guildId">,
    params: {
      readonly guildId: string | undefined;
      readonly eventId: string;
      readonly heroId?: string;
    },
    run: (
      caller: AuthorizedEventCaller,
      eventId: string,
    ) => Effect.Effect<A, unknown>,
  ) =>
    authorized(endpoint, requirement, params.guildId, (caller) => {
      for (const [key, value] of Object.entries(params)) {
        if (key !== "guildId" && !value)
          return Effect.fail(
            new EventsBadRequest({
              status: 400,
              code: `INVALID_${key.toUpperCase()}`,
            }),
          );
      }

      const eventId = params.eventId;

      return Effect.gen(function* () {
        const status = yield* getStatus(caller.guild.id, eventId);

        const manager = caller.accessPolicy.allowsAny(
          eventRequirements.manage.capabilities,
        );

        if (!status || (status === "DRAFT" && !manager))
          return yield* new EventsNotFound({
            status: 404,
            code: "EVENT_NOT_FOUND",
          });

        if (
          (status === "ARCHIVED" || status === "DRAFT") &&
          requirement !== eventRequirements.read &&
          endpoint !== "listEventAudit" &&
          endpoint !== "updateEvent" &&
          endpoint !== "deleteEvent"
        )
          return yield* new EventsAccessDenied({
            status: 403,
            code: "EVENT_NOT_PUBLISHED",
          });

        const command = run(caller, eventId);

        if (
          requirement === eventRequirements.read ||
          requirement === eventRequirements.write ||
          endpoint === "listEventAudit"
        )
          return yield* command;

        return yield* command.pipe(
          Effect.provideService(EventAuditAction, {
            guildId: caller.guild.id,
            eventId,
            actorId: caller.member.id,
            action: endpoint,
            heroId: params.heroId,
          }),
        );
      });
    });

  return { authorized, event };
};

export type EventEndpointBuilders = ReturnType<typeof eventEndpointBuilders>;
