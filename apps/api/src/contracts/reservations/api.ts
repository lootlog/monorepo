import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  ReservationResponse,
  ReservationSpotParams,
  CreateReservationRequest,
  ReservationParams,
  OrganizationReservationParamsWithId,
  MyReservationsResponse,
  MyReservationsQuery,
  ReservationSpotsResponse,
  OrganizationReservationParams,
  ReservationWindowResponse,
  ReservationWindowQuery,
  UpdateReservationRequest,
} from "./schemas.js";

export class ReservationsGroup extends apiGroup("reservations")
  .add(
    HttpApiEndpoint.get(
      "listReservationSpots",
      "/guilds/:guildId/reservation-spots",
      {
        params: OrganizationReservationParams,
        error: httpErrors(401, 403, 404, 503),
        success: ReservationSpotsResponse,
      },
    ).annotate(
      OpenApi.Summary,
      "List reservation spots with current availability",
    ),
    HttpApiEndpoint.get(
      "listSpotReservations",
      "/guilds/:guildId/reservation-spots/:spotId/reservations",
      {
        params: ReservationSpotParams,
        query: ReservationWindowQuery,
        error: httpErrors(400, 401, 403, 404, 503),
        success: ReservationWindowResponse,
      },
    ).annotate(
      OpenApi.Summary,
      "List reservations for one spot and time window",
    ),
    HttpApiEndpoint.post(
      "createReservation",
      "/guilds/:guildId/reservation-spots/:spotId/reservations",
      {
        params: ReservationSpotParams,
        payload: CreateReservationRequest,
        error: httpErrors(401, 403, 404, 409, 422, 503),
        success: ReservationResponse.pipe(HttpApiSchema.status(201)),
      },
    ).annotate(
      OpenApi.Summary,
      "Create a reservation owned by the authenticated user",
    ),
    HttpApiEndpoint.delete(
      "deleteReservation",
      "/guilds/:guildId/reservations/:reservationId",
      {
        params: OrganizationReservationParamsWithId,
        error: httpErrors(401, 403, 404),
        success: HttpApiSchema.Empty(204),
      },
    ).annotate(
      OpenApi.Summary,
      "Cancel an owned or locally moderated reservation",
    ),
    HttpApiEndpoint.put(
      "pinReservationSpot",
      "/guilds/:guildId/reservation-spot-pins/:spotId",
      {
        params: ReservationSpotParams,
        error: httpErrors(401, 403, 404, 503),
        success: HttpApiSchema.Empty(204),
      },
    ).annotate(OpenApi.Summary, "Pin a reservation spot for the current user"),
    HttpApiEndpoint.delete(
      "unpinReservationSpot",
      "/guilds/:guildId/reservation-spot-pins/:spotId",
      {
        params: ReservationSpotParams,
        error: httpErrors(401, 403, 404),
        success: HttpApiSchema.Empty(204),
      },
    ).annotate(
      OpenApi.Summary,
      "Unpin a reservation spot for the current user",
    ),
    HttpApiEndpoint.get("listMyReservations", "/users/@me/reservations", {
      query: MyReservationsQuery,
      error: httpErrors(401),
      success: MyReservationsResponse,
    }).annotate(OpenApi.Summary, "List the current user's reservations"),
    HttpApiEndpoint.delete(
      "deleteMyReservation",
      "/users/@me/reservations/:reservationId",
      {
        params: ReservationParams,
        error: httpErrors(401, 404),
        success: HttpApiSchema.Empty(204),
      },
    ).annotate(
      OpenApi.Summary,
      "Cancel one of the current user's reservations",
    ),
    HttpApiEndpoint.patch(
      "updateMyReservation",
      "/users/@me/reservations/:reservationId",
      {
        params: ReservationParams,
        payload: UpdateReservationRequest,
        error: httpErrors(401, 404, 409, 422),
        success: ReservationResponse,
      },
    ).annotate(
      OpenApi.Summary,
      "Update one of the current user's reservations",
    ),
  )
  .middleware(BearerSecurityMiddleware) {}
