import type { ReservationSpotsResponseDtoItem } from "@lootlog/client/main";

export const createSpot = (
  id: string,
  options: Partial<ReservationSpotsResponseDtoItem> = {},
): ReservationSpotsResponseDtoItem => ({
  id,
  name: id,
  level: 100,
  images: [],
  maps: [],
  isPinned: false,
  isAvailableNow: false,
  availableUntil: null,
  activeReservationCount: 0,
  hasPartnerReservations: false,
  currentReservation: null,
  nextReservation: null,
  ...options,
});
