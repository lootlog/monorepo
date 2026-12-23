import { useListEventMapVisits } from "@lootlog/client/main";
import type { EventTargetRef } from "./event-selection";

export function useEventMapVisits(
  { guildId, eventId }: EventTargetRef,
  enabled: boolean,
): ReadonlyMap<string, number> | undefined {
  const { data } = useListEventMapVisits(
    { guildId, eventId },
    { query: { enabled, refetchInterval: 60_000 } },
  );

  return enabled && data
    ? new Map(data.map((visit) => [visit.mapId, Date.parse(visit.at)]))
    : undefined;
}
