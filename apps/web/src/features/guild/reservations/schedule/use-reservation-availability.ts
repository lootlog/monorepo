import { useListSpotReservations } from "@lootlog/client/main";
import type { ReservationSettings } from "@lootlog/domain/reservations";
import {
  findFreeReservationRanges,
  getNearestFreeReservationSearchWindow,
  type ReservationPeriod,
} from "./find-nearest-free-reservation-range";
import { normalizeReservation } from "./normalize-reservation";

type ReservationAvailabilityOptions = {
  guildId: string;
  spotId: string;
  now: Date;
  settings: ReservationSettings;
  durationMinutes: number | undefined;
  period?: ReservationPeriod;
  weekdays?: readonly number[];
};

export function useReservationAvailability({
  guildId,
  spotId,
  now,
  settings,
  durationMinutes,
  period = "any",
  weekdays = [],
}: ReservationAvailabilityOptions) {
  const { from, to } = getNearestFreeReservationSearchWindow({ now, settings });

  const availability = useListSpotReservations(
    { guildId, spotId },
    { from: from.toISOString(), to: to.toISOString() },
    {
      query: {
        retry: false,
        staleTime: 0,
        enabled: durationMinutes !== undefined,
      },
    },
  );

  const results =
    durationMinutes === undefined || !availability.data
      ? []
      : findFreeReservationRanges({
          intervals: availability.data.items
            .filter(
              ({ sourceOrganization: sourceGuild }) => sourceGuild.isCurrent,
            )
            .map(normalizeReservation),
          now,
          settings,
          durationMinutes,
          period,
          weekdays,
        });

  return { availability, results };
}
