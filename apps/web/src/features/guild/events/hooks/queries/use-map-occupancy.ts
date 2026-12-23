import { useListEventMapVisits } from "@lootlog/client/main";
import { Capability } from "@lootlog/schema/permissions";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import type { EventMap } from "@/lib/api/event-types";
import {
  getMapOccupancy,
  type GuardPolicy,
  type MapOccupancy,
} from "../../components/maps/map-status";
import { useEventPresence } from "../socket/use-event-presence";

type UseMapOccupancyOptions = {
  guildId: string;
  eventId: string;
  presenceGuildId?: string;
  world?: string;
};

export type ReadMapOccupancy = (
  map: EventMap,
  policy?: GuardPolicy,
) => MapOccupancy;

export function useMapOccupancy({
  guildId,
  eventId,
  presenceGuildId = guildId,
  world,
}: UseMapOccupancyOptions) {
  const now = useMinuteTimestamp();
  const { data: access } = useGuildPermissions();

  const { presenceData } = useEventPresence({
    guildId: presenceGuildId,
    world,
  });

  const canSeeVisits =
    access?.allows(Capability.LOOTLOG_ONLINE_PLAYERS_READ) &&
    access.allows(Capability.LOOTLOG_PRESENCE_LOCATION_READ);

  const { data: visits } = useListEventMapVisits(
    { guildId, eventId },
    {
      query: {
        enabled: Boolean(guildId && eventId && canSeeVisits),
        refetchInterval: 60_000,
      },
    },
  );

  const visitsByMap = new Map(
    canSeeVisits ? visits?.map((visit) => [visit.mapId, visit]) : undefined,
  );

  const occupancyOf: ReadMapOccupancy = (map, policy) =>
    getMapOccupancy({
      map,
      policy,
      presenceData,
      visit: visitsByMap.get(map.id),
      now,
    });

  return { now, occupancyOf, presenceData };
}
