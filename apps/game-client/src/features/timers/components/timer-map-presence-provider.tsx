import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { uniqBy } from "es-toolkit";
import { useShallow } from "zustand/react/shallow";
import {
  getHeroSightingKey,
  HERO_SIGHTING_STALE_AFTER_MS,
  isCurrentHeroSighting,
  heroSightingArchiveAt,
  isHeroSightingArchived,
  isHeroSightingStale,
} from "@lootlog/domain/hero-sightings";
import { HeroSightingState } from "@lootlog/schema/hero-sightings";
import { useSocket } from "@/contexts/socket-context";
import { NpcType } from "@/api/npcs.api";
import type { HeroSightingResponseDto } from "@lootlog/client/main";
import { useLoadedHeroSightings } from "@/hooks/api/use-hero-sightings";
import { getPlayersPresenceSource } from "@/lib/players-presence-source";
import {
  getMapThreatSource,
  projectMapThreat,
  type MapThreat,
} from "@/lib/map-threat-source";
import type { MapOccupancy } from "@/lib/presence-map-index";
import { createScopedSourceRegistry } from "@/lib/scoped-source";
import type { AppSocket } from "@/lib/socket";
import type { TimerWithTimeLeft } from "../utils/timers-utils";

type PresenceTimer = Pick<
  TimerWithTimeLeft,
  | "maxSpawnTime"
  | "deletedAt"
  | "updatedAt"
  | "npc"
  | "world"
  | "guildId"
  | "mergedGuildIds"
>;

type MapProjection<Value> = {
  subscribeMap: (mapName: string, listener: () => void) => () => void;
  read: (mapName: string) => Value | undefined;
};

type TimerMapSources = {
  occupancy: MapProjection<MapOccupancy>;
  threat: MapProjection<MapThreat>;
  retain: () => () => void;
};

const emptySources = new Map<string, TimerMapSources>();

type HeroSightingIndex = ReadonlyMap<string, HeroSightingResponseDto>;

const emptyHeroSightings: HeroSightingIndex = new Map();

const TimerMapPresenceContext = createContext<{
  sources: ReadonlyMap<string, TimerMapSources>;
  heroSightings: HeroSightingIndex;
  now: number;
}>({ sources: emptySources, heroSightings: emptyHeroSightings, now: 0 });

const scopeKey = (guildId: string, world: string) =>
  JSON.stringify([guildId, world]);

const heroSightingKey = (guildId: string, world: string, heroKey: string) =>
  JSON.stringify([guildId, world, heroKey]);

function indexOpenHeroSightings(
  sightings: readonly HeroSightingResponseDto[],
): HeroSightingIndex {
  if (sightings.length === 0) return emptyHeroSightings;
  const index = new Map<string, HeroSightingResponseDto>();

  for (const sighting of sightings) {
    if (sighting.closedAt !== null) continue;
    index.set(
      heroSightingKey(sighting.guildId, sighting.world, sighting.hero.key),
      sighting,
    );
  }

  return index;
}

export const timerGuildIds = (
  timer: Pick<TimerWithTimeLeft, "guildId" | "mergedGuildIds">,
) => timer.mergedGuildIds?.map((entry) => entry.guildId) ?? [timer.guildId];

const DETECTABLE_HERO_TYPES = new Set<string>([
  NpcType.HERO,
  NpcType.EVENT_HERO,
]);

function findTimerHeroSighting(
  timer: PresenceTimer,
  heroSightings: HeroSightingIndex,
  now: number,
  includeUnconfirmed = false,
): HeroSightingResponseDto | undefined {
  if (!DETECTABLE_HERO_TYPES.has(timer.npc.type) || heroSightings.size === 0)
    return undefined;

  const heroKey = getHeroSightingKey(timer.npc.name);
  let newest: HeroSightingResponseDto | undefined;

  for (const guildId of timerGuildIds(timer)) {
    const sighting = heroSightings.get(
      heroSightingKey(guildId, timer.world, heroKey),
    );

    const matchingTimer = timer.guildId === guildId ? timer : undefined;

    if (
      sighting &&
      (includeUnconfirmed
        ? !isHeroSightingArchived(sighting, now, matchingTimer)
        : isCurrentHeroSighting(sighting, now, matchingTimer)) &&
      (!newest ||
        Date.parse(sighting.lastSeenAt) > Date.parse(newest.lastSeenAt))
    )
      newest = sighting;
  }

  return newest;
}

function getTimerMapName(
  timer: PresenceTimer,
  heroSightings: HeroSightingIndex,
  now: number,
): string | undefined {
  if (timer.npc.type === NpcType.HERO_TRACKER) return undefined;

  if (DETECTABLE_HERO_TYPES.has(timer.npc.type))
    return findTimerHeroSighting(timer, heroSightings, now)?.mapName;

  return timer.npc.location;
}

function createTimerMapSources(
  socket: AppSocket,
  guildId: string,
  world: string,
): TimerMapSources {
  const presence = getPlayersPresenceSource(socket, guildId, world);
  const threats = getMapThreatSource(socket, guildId, world);

  return {
    occupancy: {
      subscribeMap: presence.subscribeMap,
      read: presence.getMapOccupancy,
    },
    threat: { subscribeMap: threats.subscribeMap, read: threats.getMapThreat },
    retain: () => {
      const releasePresence = presence.retain();
      const releaseThreats = threats.retain();

      return () => {
        releasePresence();
        releaseThreats();
      };
    },
  };
}

const getTimerMapSources = createScopedSourceRegistry(createTimerMapSources);

function resolveTimerSources(
  socket: AppSocket | null,
  timers: readonly PresenceTimer[],
  heroSightings: HeroSightingIndex,
  now: number,
) {
  if (!socket) return emptySources;
  const sources = new Map<string, TimerMapSources>();

  for (const timer of timers) {
    if (!getTimerMapName(timer, heroSightings, now)) continue;

    for (const guildId of timerGuildIds(timer)) {
      const key = scopeKey(guildId, timer.world);

      if (!sources.has(key))
        sources.set(key, getTimerMapSources(socket, guildId, timer.world));
    }
  }

  return sources;
}

function getNextStaleAt(
  timers: readonly PresenceTimer[],
  sightings: readonly HeroSightingResponseDto[],
  now: number,
): number | undefined {
  let next: number | undefined;

  for (const sighting of sightings) {
    if (sighting.closedAt !== null) continue;

    const staleAt =
      Date.parse(sighting.lastSeenAt) + HERO_SIGHTING_STALE_AFTER_MS + 1;

    const deadline =
      sighting.state === HeroSightingState.ROAMING && staleAt > now
        ? staleAt
        : heroSightingArchiveAt(sighting);

    if (deadline > now && (next === undefined || deadline < next))
      next = deadline;
  }

  if (sightings.length > 0) {
    for (const timer of timers) {
      if (!DETECTABLE_HERO_TYPES.has(timer.npc.type)) continue;
      const end = Date.parse(timer.maxSpawnTime);

      if (end > now && (next === undefined || end < next)) next = end;
    }
  }

  return next;
}

function useHeroSightingsStaleClock(
  timers: readonly PresenceTimer[],
  sightings: readonly HeroSightingResponseDto[],
): number {
  const [now, setNow] = useState(Date.now);
  const nextStaleAt = getNextStaleAt(timers, sightings, now);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- timer that re-renders when the next presence goes stale
  useEffect(() => {
    if (nextStaleAt === undefined) return;

    const timeout = window.setTimeout(
      () => setNow(Math.max(Date.now(), nextStaleAt)),
      Math.max(0, nextStaleAt - Date.now()),
    );

    return () => window.clearTimeout(timeout);
  }, [nextStaleAt]);

  return now;
}

export function TimerMapPresenceProvider({
  timers,
  children,
}: {
  timers: readonly PresenceTimer[];
  children: ReactNode;
}) {
  const { socket } = useSocket();
  const worlds = [...new Set(timers.map((timer) => timer.world))];
  const loadedHeroSightings = useLoadedHeroSightings(worlds);
  const now = useHeroSightingsStaleClock(timers, loadedHeroSightings);
  const heroSightings = indexOpenHeroSightings(loadedHeroSightings);

  const selectSources = useShallow((entries: readonly PresenceTimer[]) =>
    resolveTimerSources(socket, entries, heroSightings, now),
  );

  const sources = selectSources(timers);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- retains the presence sources of the shown timers
  useEffect(() => {
    const releases = [...sources.values()].map((source) => source.retain());

    return () => {
      for (const release of releases) release();
    };
  }, [sources]);

  return (
    <TimerMapPresenceContext.Provider value={{ sources, heroSightings, now }}>
      {children}
    </TimerMapPresenceContext.Provider>
  );
}

function createMergedReader<Value>(merge: (values: readonly Value[]) => Value) {
  let inputs: readonly (Value | undefined)[] = [];
  let output: Value | undefined;

  return (next: readonly (Value | undefined)[]): Value | undefined => {
    if (
      next.length === inputs.length &&
      next.every((value, index) => value === inputs[index])
    )
      return output;
    inputs = next;
    const values = next.filter((value) => value !== undefined);
    output = values.length > 1 ? merge(values) : values[0];

    return output;
  };
}

function useTimerMapProjection<Value>(
  mapName: string | undefined,
  matching: readonly MapProjection<Value>[],
  merge: (values: readonly Value[]) => Value,
): Value | undefined {
  const [readMerged] = useState(() => createMergedReader(merge));

  const subscribe = (listener: () => void) => {
    if (!mapName) return () => {};

    const releases = matching.map((projection) =>
      projection.subscribeMap(mapName, listener),
    );

    return () => {
      for (const release of releases) release();
    };
  };

  const getSnapshot = () =>
    mapName
      ? readMerged(matching.map((projection) => projection.read(mapName)))
      : undefined;

  return useSyncExternalStore(subscribe, getSnapshot);
}

const mergeOccupancy = (values: readonly MapOccupancy[]): MapOccupancy => {
  const players = uniqBy(
    values.flatMap((value) => value.players),
    (player) => player.key,
  ).sort(
    (first, second) =>
      first.name.localeCompare(second.name) ||
      first.key.localeCompare(second.key),
  );

  return { players, allAfk: players.every((player) => player.isAfk) };
};

const mergeThreats = (values: readonly MapThreat[]): MapThreat =>
  projectMapThreat(
    values.flatMap((value) => value.enemies),
    Date.now(),
  );

export type TimerHeroSighting = {
  readonly sighting: HeroSightingResponseDto;
  readonly unconfirmed: boolean;
};

export function useTimerMapStatus(timer: PresenceTimer) {
  const { sources, heroSightings, now } = useContext(TimerMapPresenceContext);
  const mapName = getTimerMapName(timer, heroSightings, now);
  const occupancies: MapProjection<MapOccupancy>[] = [];
  const threats: MapProjection<MapThreat>[] = [];

  if (mapName) {
    for (const guildId of timerGuildIds(timer)) {
      const source = sources.get(scopeKey(guildId, timer.world));

      if (!source) continue;
      occupancies.push(source.occupancy);
      threats.push(source.threat);
    }
  }

  const occupancy = useTimerMapProjection(mapName, occupancies, mergeOccupancy);
  const threat = useTimerMapProjection(mapName, threats, mergeThreats);

  const sighting = findTimerHeroSighting(timer, heroSightings, now, true);

  const heroSighting: TimerHeroSighting | undefined = sighting
    ? { sighting, unconfirmed: isHeroSightingStale(sighting, now) }
    : undefined;

  return { occupancy, threat, heroSighting };
}
