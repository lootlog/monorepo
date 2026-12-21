import { encodeLootPage } from "#src/loots/loot-response.schema";
import { LootListResponse } from "#src/contracts/loots/schemas";
import { Capability } from "@lootlog/schema/permissions";
import { EventAuditAction } from "#src/events/event-audit";
import {
  EventMutationResponse,
  EventOverviewResponse,
  EventsListResponse,
} from "#src/events/catalog/event-response.schema";
import { encodeUnknownResponse } from "#src/shared/schema/encode-response";
import { Effect, Schema } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import {
  eventRequirements,
  EventsAccessDenied,
  canConfigureTargets,
  isScoringField,
} from "./events-authorization.js";
import type {
  EventEndpointBuilders,
  EventEndpointHandlers,
} from "./events-endpoint.js";

const { points, read, manage, remove, scoring } = eventRequirements;

const editRequirement = {
  capabilities: [...manage.capabilities, ...scoring.capabilities],
  mode: "any",
} as const;

export const eventCatalogHandlers = (
  { authorized, event }: EventEndpointBuilders,
  operations: Pick<EventDataOperations, "catalog">,
) =>
  ({
    listEvents: ({ params, query }) =>
      authorized("listEvents", read, params.guildId, (caller) =>
        operations.catalog
          .getEvents(
            caller.guild,
            caller.accessPolicy,
            query.world,
            query.activeOnly,
            [...caller.roles],
            query.includeStats ? caller.member.id : undefined,
          )
          .pipe(
            Effect.map((value) =>
              encodeUnknownResponse(EventsListResponse, value),
            ),
          ),
      ),
    createEvent: ({ params, payload }) =>
      authorized("createEvent", manage, params.guildId, (caller) =>
        Effect.gen(function* () {
          if (
            !canConfigureTargets(caller, payload.heroNpcs ?? []) ||
            (!caller.accessPolicy.allowsAny(scoring.capabilities) &&
              Object.keys(payload).some(isScoringField))
          )
            return yield* new EventsAccessDenied({
              status: 403,
              code: "EVENT_EDIT_DENIED",
            });

          return yield* operations.catalog
            .createEvent(payload, caller.guild)
            .pipe(
              Effect.provideService(EventAuditAction, {
                guildId: caller.guild.id,
                actorId: caller.member.id,
                action: "createEvent",
              }),
              Effect.map((value) =>
                encodeUnknownResponse(EventMutationResponse, value),
              ),
            );
        }),
      ),
    showEvent: ({ params }) =>
      event("showEvent", read, params, (caller, eventId) =>
        operations.catalog
          .getEvent(
            caller.guild,
            eventId,
            [...caller.roles],
            caller.accessPolicy,
          )
          .pipe(
            Effect.map((value) =>
              encodeUnknownResponse(EventOverviewResponse, value),
            ),
          ),
      ),
    deleteEvent: ({ params }) =>
      event("deleteEvent", remove, params, (caller, eventId) =>
        operations.catalog.deleteEvent(
          caller.guild,
          eventId,
          [...caller.roles],
          caller.accessPolicy,
        ),
      ),
    updateEvent: ({ params, payload }) =>
      event("updateEvent", editRequirement, params, (caller, eventId) =>
        Effect.gen(function* () {
          const fields = Object.keys(payload).filter(
            (key) => key !== "expectedUpdatedAt",
          );

          if (
            !canConfigureTargets(caller, payload.heroNpcs ?? []) ||
            fields.some(
              (key) =>
                !caller.accessPolicy.allowsAny(
                  isScoringField(key)
                    ? scoring.capabilities
                    : manage.capabilities,
                ),
            )
          )
            return yield* new EventsAccessDenied({
              status: 403,
              code: "EVENT_EDIT_DENIED",
            });

          return yield* operations.catalog
            .updateEvent(
              caller.guild,
              eventId,
              payload,
              [...caller.roles],
              caller.accessPolicy,
            )
            .pipe(
              Effect.map((value) =>
                encodeUnknownResponse(EventMutationResponse, value),
              ),
            );
        }),
      ),
    listEventAudit: ({ params }) =>
      event("listEventAudit", manage, params, (caller, eventId) =>
        operations.catalog.listEventAudit(
          caller.guild.id,
          eventId,
          [...caller.roles],
          caller.accessPolicy,
        ),
      ),
    getEventActivityReport: ({ params, query }) =>
      event("getEventActivityReport", read, params, (caller, eventId) =>
        operations.catalog.getEventActivityReport(caller, eventId, query),
      ),
    listEventWindowHistory: ({ params, query }) =>
      event("listEventWindowHistory", read, params, (caller, eventId) =>
        operations.catalog.listEventWindowHistory(caller, eventId, query),
      ),
    listEventLoots: ({ params, query }) =>
      event("listEventLoots", read, params, (caller, eventId) =>
        caller.accessPolicy.allows(Capability.LOOTLOG_LOOTS_READ)
          ? operations.catalog
              .listLoots(
                caller.guild,
                eventId,
                [...caller.roles],
                caller.accessPolicy,
                query,
              )
              .pipe(
                Effect.map(encodeLootPage),
                Effect.map(Schema.decodeUnknownSync(LootListResponse)),
              )
          : Effect.fail(
              new EventsAccessDenied({ status: 403, code: "FORBIDDEN" }),
            ),
      ),
    showEventAnalytics: ({ params }) =>
      event("showEventAnalytics", read, params, (caller, eventId) =>
        operations.catalog.getAnalytics(
          caller.guild,
          eventId,
          [...caller.roles],
          caller.accessPolicy,
        ),
      ),
    listEventMaps: ({ params, query }) =>
      event("listEventMaps", read, params, (caller, eventId) =>
        operations.catalog.getEventMaps(
          caller.guild,
          eventId,
          [...caller.roles],
          caller.accessPolicy,
          query.heroId,
        ),
      ),
    correctEventAttendance: ({ params, payload }) =>
      event("correctEventAttendance", points, params, (caller, eventId) =>
        operations.catalog
          .recalculatePoints(
            caller,
            eventId,
            {},
            { ...payload, killId: params.killId, userId: caller.userId },
          )
          .pipe(Effect.asVoid),
      ),
    recalculateEventPoints: ({ params, query }) =>
      event("recalculateEventPoints", scoring, params, (caller, eventId) =>
        operations.catalog.recalculatePoints(caller, eventId, query),
      ),
  }) satisfies EventEndpointHandlers;
