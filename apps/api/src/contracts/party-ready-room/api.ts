import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import {
  ActivePartyGatheringsQuery,
  ActivePartyGatheringsResponse,
  PartyReadyRoomResponse,
  PartyReadyRoomParams,
  ApplyToPartyReadyRoomRequest,
  PartyReadyRoomUpdateResponse,
  PartyRevisionRequest,
  CreatePartyGatheringRequest,
  PartyReadyRoomsResponse,
  ObservePartyRequest,
  PartyParticipantActionRequest,
  PartyInvitationTargetsResponse,
  ResolvePartyInvitationsRequest,
  PartyParticipantIdentity,
} from "./schemas.js";

export class PartyReadyRoomGroup extends HttpApiGroup.make(
  "party-ready-room",
).add(
  HttpApiEndpoint.get(
    "getActiveReadyRoom",
    "/messaging/party-gathering/active",
    {
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(401))],
      query: ActivePartyGatheringsQuery,
      success: ActivePartyGatheringsResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getActiveReadyRoom"),
  HttpApiEndpoint.get("listReadyRooms", "/messaging/party-gathering", {
    error: [HttpErrorResponse.pipe(HttpApiSchema.status(401))],
    success: PartyReadyRoomsResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "listReadyRooms"),
  HttpApiEndpoint.post("createReadyRoom", "/messaging/party-gathering", {
    error: [
      HttpErrorResponse.pipe(HttpApiSchema.status(401)),
      HttpErrorResponse.pipe(HttpApiSchema.status(403)),
      HttpErrorResponse.pipe(HttpApiSchema.status(409)),
    ],
    payload: CreatePartyGatheringRequest,
    success: PartyReadyRoomResponse.pipe(HttpApiSchema.status(201)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createReadyRoom")
    .annotate(OpenApi.Summary, "Create a party gathering Ready Room"),
  HttpApiEndpoint.get(
    "getReadyRoom",
    "/messaging/party-gathering/:notificationId",
    {
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(422)),
      ],
      params: PartyReadyRoomParams,
      success: PartyReadyRoomResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getReadyRoom"),
  HttpApiEndpoint.post(
    "applyToReadyRoom",
    "/messaging/party-gathering/:notificationId/applications",
    {
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
        HttpErrorResponse.pipe(HttpApiSchema.status(422)),
      ],
      params: PartyReadyRoomParams,
      payload: ApplyToPartyReadyRoomRequest,
      success: PartyReadyRoomResponse.pipe(HttpApiSchema.status(201)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "applyToReadyRoom"),
  HttpApiEndpoint.delete(
    "withdrawFromReadyRoom",
    "/messaging/party-gathering/:notificationId/applications/me",
    {
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
        HttpErrorResponse.pipe(HttpApiSchema.status(422)),
      ],
      params: PartyReadyRoomParams,
      payload: PartyParticipantIdentity,
      success: PartyReadyRoomUpdateResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "withdrawFromReadyRoom"),
  HttpApiEndpoint.delete(
    "removeFromReadyRoom",
    "/messaging/party-gathering/:notificationId/participants",
    {
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
        HttpErrorResponse.pipe(HttpApiSchema.status(422)),
      ],
      params: PartyReadyRoomParams,
      payload: PartyParticipantActionRequest,
      success: PartyReadyRoomUpdateResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "removeFromReadyRoom"),
  HttpApiEndpoint.post(
    "resolveReadyRoomInvitationTargets",
    "/messaging/party-gathering/:notificationId/invitations/targets",
    {
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(422)),
      ],
      params: PartyReadyRoomParams,
      payload: ResolvePartyInvitationsRequest,
      success: PartyInvitationTargetsResponse.pipe(HttpApiSchema.status(201)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "resolveReadyRoomInvitationTargets"),
  HttpApiEndpoint.post(
    "observeReadyRoomParty",
    "/messaging/party-gathering/:notificationId/party-observation",
    {
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
        HttpErrorResponse.pipe(HttpApiSchema.status(422)),
      ],
      params: PartyReadyRoomParams,
      payload: ObservePartyRequest,
      success: PartyReadyRoomResponse.pipe(HttpApiSchema.status(201)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "observeReadyRoomParty"),
  HttpApiEndpoint.post(
    "cancelReadyRoom",
    "/messaging/party-gathering/:notificationId/cancel",
    {
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
        HttpErrorResponse.pipe(HttpApiSchema.status(422)),
      ],
      params: PartyReadyRoomParams,
      payload: PartyRevisionRequest,
      success: PartyReadyRoomUpdateResponse.pipe(HttpApiSchema.status(201)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "cancelReadyRoom"),
  HttpApiEndpoint.post(
    "extendReadyRoom",
    "/messaging/party-gathering/:notificationId/extension",
    {
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
        HttpErrorResponse.pipe(HttpApiSchema.status(422)),
      ],
      params: PartyReadyRoomParams,
      payload: PartyRevisionRequest,
      success: PartyReadyRoomResponse.pipe(HttpApiSchema.status(201)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "extendReadyRoom")
    .annotate(
      OpenApi.Summary,
      "Restart the organizer's party gathering lifetime",
    ),
) {}
