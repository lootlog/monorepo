import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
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

export class PartyReadyRoomGroup extends apiGroup("party-ready-room")
  .add(
    HttpApiEndpoint.get(
      "getActiveReadyRoom",
      "/messaging/party-gathering/active",
      {
        error: httpErrors(401),
        query: ActivePartyGatheringsQuery,
        success: ActivePartyGatheringsResponse,
      },
    ),
    HttpApiEndpoint.get("listReadyRooms", "/messaging/party-gathering", {
      error: httpErrors(401),
      success: PartyReadyRoomsResponse,
    }),
    HttpApiEndpoint.post("createReadyRoom", "/messaging/party-gathering", {
      error: httpErrors(401, 403, 409),
      payload: CreatePartyGatheringRequest,
      success: PartyReadyRoomResponse.pipe(HttpApiSchema.status(201)),
    }).annotate(OpenApi.Summary, "Create a party gathering Ready Room"),
    HttpApiEndpoint.get(
      "getReadyRoom",
      "/messaging/party-gathering/:notificationId",
      {
        error: httpErrors(401, 403, 404, 422),
        params: PartyReadyRoomParams,
        success: PartyReadyRoomResponse,
      },
    ),
    HttpApiEndpoint.post(
      "applyToReadyRoom",
      "/messaging/party-gathering/:notificationId/applications",
      {
        error: httpErrors(401, 403, 404, 409, 422),
        params: PartyReadyRoomParams,
        payload: ApplyToPartyReadyRoomRequest,
        success: PartyReadyRoomResponse.pipe(HttpApiSchema.status(201)),
      },
    ),
    HttpApiEndpoint.delete(
      "withdrawFromReadyRoom",
      "/messaging/party-gathering/:notificationId/applications/me",
      {
        error: httpErrors(401, 403, 404, 409, 422),
        params: PartyReadyRoomParams,
        payload: PartyParticipantIdentity,
        success: PartyReadyRoomUpdateResponse,
      },
    ),
    HttpApiEndpoint.delete(
      "removeFromReadyRoom",
      "/messaging/party-gathering/:notificationId/participants",
      {
        error: httpErrors(401, 403, 404, 409, 422),
        params: PartyReadyRoomParams,
        payload: PartyParticipantActionRequest,
        success: PartyReadyRoomUpdateResponse,
      },
    ),
    HttpApiEndpoint.post(
      "resolveReadyRoomInvitationTargets",
      "/messaging/party-gathering/:notificationId/invitations/targets",
      {
        error: httpErrors(401, 403, 404, 422),
        params: PartyReadyRoomParams,
        payload: ResolvePartyInvitationsRequest,
        success: PartyInvitationTargetsResponse.pipe(HttpApiSchema.status(201)),
      },
    ),
    HttpApiEndpoint.post(
      "observeReadyRoomParty",
      "/messaging/party-gathering/:notificationId/party-observation",
      {
        error: httpErrors(401, 403, 404, 409, 422),
        params: PartyReadyRoomParams,
        payload: ObservePartyRequest,
        success: PartyReadyRoomResponse.pipe(HttpApiSchema.status(201)),
      },
    ),
    HttpApiEndpoint.post(
      "cancelReadyRoom",
      "/messaging/party-gathering/:notificationId/cancel",
      {
        error: httpErrors(401, 403, 404, 409, 422),
        params: PartyReadyRoomParams,
        payload: PartyRevisionRequest,
        success: PartyReadyRoomUpdateResponse.pipe(HttpApiSchema.status(201)),
      },
    ),
    HttpApiEndpoint.post(
      "extendReadyRoom",
      "/messaging/party-gathering/:notificationId/extension",
      {
        error: httpErrors(401, 403, 404, 409, 422),
        params: PartyReadyRoomParams,
        payload: PartyRevisionRequest,
        success: PartyReadyRoomResponse.pipe(HttpApiSchema.status(201)),
      },
    ).annotate(
      OpenApi.Summary,
      "Restart the organizer's party gathering lifetime",
    ),
  )
  .middleware(BearerSecurityMiddleware) {}
