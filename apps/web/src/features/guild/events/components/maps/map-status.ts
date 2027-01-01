import {
  eventMapCheckMs,
  isGuardLevelEligible,
} from "@lootlog/domain/event-hero-visibility";
import type { EventMapVisitDto } from "@lootlog/client/main";
import type { EventHeroNpc, EventMap } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";

export type MapOccupancy =
  | { state: "GUARDED"; name: string }
  | { state: "CHECKED"; name: string; at: string }
  | { state: "EMPTY"; at?: string; name?: string; afk?: string }
  | { state: "UNKNOWN" };

export const OCCUPANCY_BACKGROUND_CLASS: Record<MapOccupancy["state"], string> =
  {
    GUARDED: "bg-signal-ready/5",
    CHECKED: "bg-signal-timer/5",
    EMPTY: "bg-signal-alert/5",
    UNKNOWN: "bg-muted/20",
  };

export const WINDOW_CLOSED_CLASS = "bg-muted/20";

export type GuardPolicy = Pick<
  EventHeroNpc,
  | "guardMode"
  | "npcLvl"
  | "npcType"
  | "minCharacterLevel"
  | "maxCharacterLevel"
  | "patrolFreshMinutes"
> & { maxSpawnTime?: string };

export const onEventMap = (
  map: Pick<EventMap, "mapId" | "mapName">,
  player: PlayerPresence,
) =>
  player.mapId !== undefined
    ? player.mapId === map.mapId
    : player.mapName === map.mapName;

export function findMapGuard(
  map: Pick<EventMap, "mapId" | "mapName">,
  players: Iterable<PlayerPresence>,
  policy?: GuardPolicy,
) {
  const requiresLevel =
    policy?.guardMode === "AUTOMATIC" ||
    policy?.guardMode === "ACTIVE_ASSIGNED";

  let afk: PlayerPresence | undefined;

  for (const player of players) {
    if (!onEventMap(map, player)) continue;

    if (
      requiresLevel &&
      !isGuardLevelEligible(policy, player.lvl, player.dropDestroyLevel)
    )
      continue;

    if (!player.isAfk) return player;
    afk ??= player;
  }

  return afk;
}

type MapOccupancyInput = {
  map: Pick<EventMap, "mapId" | "mapName" | "assignedMembers">;
  policy?: GuardPolicy;
  presenceData?: Map<string, PlayerPresence[]>;
  visit?: EventMapVisitDto;
  now: number;
};

export function getMapOccupancy({
  map,
  policy,
  presenceData,
  visit,
  now,
}: MapOccupancyInput): MapOccupancy {
  const guard =
    presenceData &&
    findMapGuard(map, [...presenceData.values()].flat(), policy);

  if (guard && !guard.isAfk) return { state: "GUARDED", name: guard.name };

  if (
    visit &&
    now - Date.parse(visit.at) < eventMapCheckMs(policy?.patrolFreshMinutes)
  )
    return { state: "CHECKED", name: visit.memberName, at: visit.at };

  const reservable = policy?.guardMode !== "AUTOMATIC";

  if (!presenceData && !(reservable && map.assignedMembers.length === 0))
    return { state: "UNKNOWN" };

  return {
    state: "EMPTY",
    at: visit?.at,
    name: visit?.memberName,
    afk: guard?.name,
  };
}

export const isMapCovered = ({ state }: MapOccupancy) =>
  state === "GUARDED" || state === "CHECKED";
