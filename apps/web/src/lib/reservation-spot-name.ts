import type { ReservationSpotsResponseDto } from "@lootlog/client/main";

export const getReservationSpotName = (
  spots: ReservationSpotsResponseDto | undefined,
  spotId: string | undefined,
) => spots?.find((spot) => spot.id === spotId)?.name;
