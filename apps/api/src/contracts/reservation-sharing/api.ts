import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  AcceptedReservationShareResponse,
  ReservationShareTokenPath,
  AcceptReservationShareInvitationRequest,
  CreatedReservationShareInvitationResponse,
  ReservationSharingOrganizationPath,
  ReservationSharesResponse,
  ReservationShareInvitationPreviewResponse,
  ReservationShareInvitationPath,
  ReservationSharePath,
} from "./schemas.js";

export class ReservationSharingGroup extends apiGroup("reservation-sharing")
  .add(
    HttpApiEndpoint.get(
      "listReservationShares",
      "/guilds/:guildId/reservation-shares",
      {
        params: ReservationSharingOrganizationPath,
        error: httpErrors(401, 403, 404),
        success: ReservationSharesResponse,
      },
    ).annotate(
      OpenApi.Summary,
      "List reservation calendar partners and pending invitations",
    ),
    HttpApiEndpoint.post(
      "createReservationShareInvitation",
      "/guilds/:guildId/reservation-share-invitations",
      {
        params: ReservationSharingOrganizationPath,
        error: httpErrors(401, 403, 404),
        success: CreatedReservationShareInvitationResponse.pipe(
          HttpApiSchema.status(201),
        ),
      },
    ).annotate(
      OpenApi.Summary,
      "Create a single-use reservation sharing invitation",
    ),
    HttpApiEndpoint.delete(
      "revokeReservationShareInvitation",
      "/guilds/:guildId/reservation-share-invitations/:invitationId",
      {
        params: ReservationShareInvitationPath,
        error: httpErrors(401, 403, 404),
        success: HttpApiSchema.Empty(204),
      },
    ).annotate(
      OpenApi.Summary,
      "Revoke a pending reservation sharing invitation",
    ),
    HttpApiEndpoint.delete(
      "revokeReservationShare",
      "/guilds/:guildId/reservation-shares/:shareId",
      {
        params: ReservationSharePath,
        error: httpErrors(401, 403, 404),
        success: HttpApiSchema.Empty(204),
      },
    ).annotate(OpenApi.Summary, "Stop sharing reservation calendars"),
    HttpApiEndpoint.get(
      "previewReservationShareInvitation",
      "/reservation-share-invitations/:token",
      {
        params: ReservationShareTokenPath,
        error: httpErrors(401, 404, 409, 410),
        success: ReservationShareInvitationPreviewResponse,
      },
    ).annotate(OpenApi.Summary, "Preview a reservation sharing invitation"),
    HttpApiEndpoint.post(
      "acceptReservationShareInvitation",
      "/reservation-share-invitations/:token",
      {
        params: ReservationShareTokenPath,
        payload: AcceptReservationShareInvitationRequest,
        error: httpErrors(401, 404, 409, 410),
        success: AcceptedReservationShareResponse.pipe(
          HttpApiSchema.status(201),
        ),
      },
    ).annotate(OpenApi.Summary, "Accept a reservation sharing invitation"),
  )
  .middleware(BearerSecurityMiddleware) {}
