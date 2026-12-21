import { isGuardLevelEligible } from "@lootlog/domain/event-hero-visibility";
import type { EventHeroNpc, EventMap } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";

export type MapStatus =
  | "ASSIGNED_PRESENT"
  | "ASSIGNED_ABSENT"
  | "ASSIGNED_AFK"
  | "ASSIGNED_UNKNOWN"
  | "UNASSIGNED";

export const STATUS_STYLES: Record<MapStatus, { bg: string }> = {
  ASSIGNED_PRESENT: {
    bg: "bg-signal-ready/10",
  },
  ASSIGNED_ABSENT: {
    bg: "bg-signal-timer/10",
  },
  ASSIGNED_AFK: {
    bg: "bg-signal-timer/10",
  },
  ASSIGNED_UNKNOWN: {
    bg: "bg-signal-timer/10",
  },
  UNASSIGNED: {
    bg: "bg-signal-alert/10",
  },
};

export const WINDOW_CLOSED_STYLE = {
  bg: "bg-muted/50",
};

export const onEventMap = (
  map: Pick<EventMap, "mapId" | "mapName">,
  player: PlayerPresence,
) =>
  player.mapId !== undefined
    ? player.mapId === map.mapId
    : player.mapName === map.mapName;

export type GuardPolicy = Pick<
  EventHeroNpc,
  "guardMode" | "npcLvl" | "npcType" | "minCharacterLevel" | "maxCharacterLevel"
>;

export const getMapStatus = (
  map: EventMap,
  presenceData?: Map<string, PlayerPresence[]>,
  policy?: GuardPolicy,
): MapStatus => {
  const automatic = policy?.guardMode === "AUTOMATIC";

  if (!automatic && !map.assignedMembers?.length) return "UNASSIGNED";

  if (!presenceData) {
    return "ASSIGNED_UNKNOWN";
  }

  if (presenceData.size === 0) {
    return "ASSIGNED_ABSENT";
  }

  const candidates = automatic
    ? presenceData.values()
    : map.assignedMembers.map(
        (member) => presenceData.get(member.userId) ?? [],
      );

  return getGuardPresence(map, candidates, policy);
};

export function getGuardPresence(
  map: Pick<EventMap, "mapId" | "mapName">,
  candidates: Iterable<readonly PlayerPresence[]>,
  policy?: GuardPolicy,
) {
  const requiresLevel =
    policy?.guardMode === "AUTOMATIC" ||
    policy?.guardMode === "ACTIVE_ASSIGNED";

  let afk = false;

  for (const players of candidates) {
    for (const player of players) {
      if (!onEventMap(map, player)) continue;

      if (
        requiresLevel &&
        !isGuardLevelEligible(policy, player.lvl, player.dropDestroyLevel)
      )
        continue;

      if (!player.isAfk) return "ASSIGNED_PRESENT";
      afk = true;
    }
  }

  if (afk) return "ASSIGNED_AFK";

  return "ASSIGNED_ABSENT";
}

export function isCoverageGap(status: MapStatus) {
  return (
    status === "UNASSIGNED" ||
    status === "ASSIGNED_ABSENT" ||
    status === "ASSIGNED_AFK"
  );
}
