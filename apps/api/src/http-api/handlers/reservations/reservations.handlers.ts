import {
  GuildWorkspaceData,
  MyReservationsData,
  ReservationReadData,
} from "#src/reservations/reservations-data";
import type { GuildWorkspaceOperationError } from "#src/guilds/guild-workspace-access";
import {
  ReservationBoundary,
  MyReservationsBoundary,
  ReservationSpotsBoundary,
  ReservationWindowBoundary,
} from "./reservation-response.schema.js";
import { Effect } from "effect";
import { Capability } from "@lootlog/schema/permissions";
import type { ReservationViewerContext } from "#src/reservations/reservation-viewer";
import type {
  CreateReservationRequest,
  MyReservationsQuery,
  ReservationWindowQuery,
  UpdateReservationRequest,
} from "#src/contracts/reservations/schemas";
import {
  type GuildWorkspaceGuildAccess,
  identity,
  requireGuild,
  decode,
  toGuildWorkspaceHttpResponse,
} from "../../access/guild-workspace.access.js";
import { HttpApiBuilder } from "effect/http-api";
import { LootlogApi } from "../../lootlog-api.js";

const data = <A>(
  operation: (
    service: GuildWorkspaceData["Service"],
  ) => Effect.Effect<A, GuildWorkspaceOperationError>,
) => Effect.flatMap(GuildWorkspaceData, operation);

const myReservationsData = <A>(
  operation: (
    service: MyReservationsData["Service"],
  ) => Effect.Effect<A, GuildWorkspaceOperationError>,
) => Effect.flatMap(MyReservationsData, operation);

const readData = <A>(
  operation: (
    service: ReservationReadData["Service"],
  ) => Effect.Effect<A, GuildWorkspaceOperationError>,
) => Effect.flatMap(ReservationReadData, operation);

const toViewer = (
  access: GuildWorkspaceGuildAccess,
): ReservationViewerContext => ({
  guildId: access.guildId,
  userId: access.userId,
  discordId: access.discordId,
  permissions: [...access.permissions],
});

export const listReservationSpots = Effect.fn("listReservationSpots")(
  function* (guildId: string) {
    const access = yield* requireGuild(guildId, [
      Capability.LOOTLOG_RESERVATIONS_READ,
    ]);

    const value = yield* readData((service) =>
      service.listSpots(toViewer(access)),
    );

    return yield* decode(ReservationSpotsBoundary, value);
  },
);

const listSpotReservations = Effect.fn("listSpotReservations")(function* (
  guildId: string,
  spotId: string,
  query: ReservationWindowQuery,
) {
  const access = yield* requireGuild(guildId, [
    Capability.LOOTLOG_RESERVATIONS_READ,
  ]);

  const value = yield* readData((service) =>
    service.listWindow(toViewer(access), spotId, query.from, query.to),
  );

  return yield* decode(ReservationWindowBoundary, value);
});

export const createReservation = Effect.fn("createReservation")(function* (
  guildId: string,
  spotId: string,
  payload: CreateReservationRequest,
) {
  const access = yield* requireGuild(guildId, [
    Capability.LOOTLOG_RESERVATIONS_READ,
    Capability.LOOTLOG_RESERVATIONS_WRITE,
  ]);

  const value = yield* data((service) =>
    service.create(toViewer(access), spotId, payload),
  );

  return yield* decode(ReservationBoundary, value);
});

const deleteVisibleReservation = Effect.fn("deleteVisibleReservation")(
  function* (guildId: string, reservationId: number) {
    const access = yield* requireGuild(guildId, [
      Capability.LOOTLOG_RESERVATIONS_READ,
      Capability.LOOTLOG_RESERVATIONS_WRITE,
    ]);

    yield* data((service) =>
      service.deleteVisible(toViewer(access), reservationId),
    );
  },
);

const setReservationSpotPin = Effect.fn("setReservationSpotPin")(function* (
  guildId: string,
  spotId: string,
  pinned: boolean,
) {
  const access = yield* requireGuild(guildId, [
    Capability.LOOTLOG_RESERVATIONS_READ,
  ]);

  yield* readData((service) =>
    pinned
      ? service.pinSpot(access.userId, access.guildId, spotId)
      : service.unpinSpot(access.userId, access.guildId, spotId),
  );
});

const pinReservationSpot = (guildId: string, spotId: string) =>
  setReservationSpotPin(guildId, spotId, true);

const unpinReservationSpot = (guildId: string, spotId: string) =>
  setReservationSpotPin(guildId, spotId, false);

const listMyReservations = Effect.fn("listMyReservations")(function* (
  query: MyReservationsQuery,
) {
  const current = yield* identity;

  const value = yield* myReservationsData((service) =>
    service.listMine(current, query),
  );

  return yield* decode(MyReservationsBoundary, value);
});

const deleteMyReservation = Effect.fn("deleteMyReservation")(function* (
  reservationId: number,
) {
  const current = yield* identity;
  yield* data((service) => service.deleteOwned(current, reservationId));
});

const updateMyReservation = Effect.fn("updateMyReservation")(function* (
  reservationId: number,
  payload: UpdateReservationRequest,
) {
  const current = yield* identity;

  const value = yield* data((service) =>
    service.updateOwned(current, reservationId, payload),
  );

  return yield* decode(ReservationBoundary, value);
});

export const ReservationsHandlers = HttpApiBuilder.group(
  LootlogApi,
  "reservations",
  (handlers) =>
    handlers
      .handle("listReservationSpots", ({ params }) =>
        toGuildWorkspaceHttpResponse(listReservationSpots(params.guildId)),
      )
      .handle("listSpotReservations", ({ params, query }) =>
        toGuildWorkspaceHttpResponse(
          listSpotReservations(params.guildId, params.spotId, query),
        ),
      )
      .handle("createReservation", ({ params, payload }) =>
        toGuildWorkspaceHttpResponse(
          createReservation(params.guildId, params.spotId, payload),
        ),
      )
      .handle("deleteReservation", ({ params }) =>
        toGuildWorkspaceHttpResponse(
          deleteVisibleReservation(params.guildId, params.reservationId),
        ),
      )
      .handle("pinReservationSpot", ({ params }) =>
        toGuildWorkspaceHttpResponse(
          pinReservationSpot(params.guildId, params.spotId),
        ),
      )
      .handle("unpinReservationSpot", ({ params }) =>
        toGuildWorkspaceHttpResponse(
          unpinReservationSpot(params.guildId, params.spotId),
        ),
      )
      .handle("listMyReservations", ({ query }) =>
        toGuildWorkspaceHttpResponse(listMyReservations(query)),
      )
      .handle("deleteMyReservation", ({ params }) =>
        toGuildWorkspaceHttpResponse(deleteMyReservation(params.reservationId)),
      )
      .handle("updateMyReservation", ({ params, payload }) =>
        toGuildWorkspaceHttpResponse(
          updateMyReservation(params.reservationId, payload),
        ),
      ),
);
