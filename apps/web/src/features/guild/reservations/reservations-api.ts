import { getListReservationSpotsQueryOptions } from "@lootlog/client/main";

export const reservationSpotsQueryOptions = (guildId: string) =>
  getListReservationSpotsQueryOptions(
    { guildId },
    {
      query: {
        enabled: Boolean(guildId),
        staleTime: 30_000,
      },
    },
  );
