import { useState } from "react";
import { Predicate } from "effect";
import {
  useListEventMapVisits,
  type EventMapResponseDto,
  type EventMapsResponseDto,
} from "@lootlog/client/main";
import { useGuardPresence, type GuardPresence } from "./event-guard-presence";
import type { EventTargetRef } from "./event-selection";

type Visit = { at: number; name: string };

function activeVisitor(visitor: GuardPresence | undefined) {
  return Predicate.isString(visitor) ? undefined : visitor;
}

function useDepartures(
  { guildId, eventId, heroId, world }: EventTargetRef,
  maps: EventMapResponseDto[],
  visitors: ReadonlyMap<number, GuardPresence> | undefined,
  now: number,
) {
  const scope = JSON.stringify([guildId, eventId, heroId, world]);

  const [previous, setPrevious] = useState({
    scope,
    visitors,
    departures: new Map<string, Visit>(),
  });

  if (previous.scope === scope && previous.visitors === visitors)
    return previous.departures;

  const departures = new Map<string, Visit>();

  if (previous.scope === scope && visitors && previous.visitors) {
    for (const map of maps) {
      if (activeVisitor(visitors.get(map.mapId))) continue;

      const before = activeVisitor(previous.visitors.get(map.mapId));

      const departure = before
        ? { at: now, name: before.name }
        : previous.departures.get(map.id);

      if (departure) departures.set(map.id, departure);
    }
  }

  setPrevious({ scope, visitors, departures });

  return departures;
}

export function useEventMapVisits(
  targetRef: EventTargetRef,
  hero: EventMapsResponseDto["heroNpcs"][number],
  maps: EventMapResponseDto[],
  enabled: boolean,
  now: number,
) {
  const automatic = hero.guardMode === "AUTOMATIC";
  const presence = useGuardPresence(targetRef, hero, maps, enabled);

  const bystanders = useGuardPresence(
    targetRef,
    hero,
    maps,
    enabled && !automatic,
    "visitors",
  );

  const visitors = automatic ? presence : bystanders;
  const departures = useDepartures(targetRef, maps, visitors, now);

  const { data, isError } = useListEventMapVisits(
    { guildId: targetRef.guildId, eventId: targetRef.eventId },
    { query: { enabled, refetchInterval: 60_000 } },
  );

  const visits = new Map<string, Visit>();
  const history = enabled && !isError ? data : undefined;

  if (history) {
    for (const visit of history)
      visits.set(visit.mapId, {
        at: Date.parse(visit.at),
        name: visit.memberName,
      });
  }

  for (const [id, visit] of departures) {
    if (now - visit.at < 86_400_000 && visit.at > (visits.get(id)?.at ?? 0))
      visits.set(id, visit);
  }

  const visitFor = (map: EventMapResponseDto, max?: number) => {
    const visitor = activeVisitor(visitors?.get(map.mapId));
    const last = visits.get(map.id);
    const visited = visitor ? now : last?.at;

    return {
      visited,
      live: Boolean(visitor),
      visitorName: visitor?.name ?? last?.name,
      afterMax: max !== undefined && visited !== undefined && visited >= max,
      asOf: history || visited !== undefined ? now : 0,
    };
  };

  return {
    presence,
    visits,
    visitFor,
    canSort: Boolean(history || visits.size),
  };
}
