import { useSyncExternalStore } from "react";
import { useShallow } from "zustand/react/shallow";
import type {
  EventMapResponseDto,
  EventMapsResponseDto,
} from "@lootlog/client/main";
import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { isGuardLevelEligible } from "@lootlog/domain/event-hero-visibility";
import { Capability } from "@lootlog/schema/permissions";
import { useSocket } from "@/contexts/socket-context";
import {
  canReadPresenceLocation,
  type PlayerPresenceResponse,
} from "@/lib/online-players-presence";
import { getPlayersPresenceSource } from "@/lib/players-presence-source";
import type { EventTargetRef } from "./event-selection";

type Hero = EventMapsResponseDto["heroNpcs"][number];

export type GuardPresence =
  | "absent"
  | "afk"
  | "unknown"
  | "vacant"
  | { name: string };

type Coverage = Map<number, GuardPresence>;

export function canReadGuardPresence(access: AccessPolicy) {
  return (
    access.allows(Capability.LOOTLOG_ONLINE_PLAYERS_READ) &&
    access.allows(Capability.LOOTLOG_PRESENCE_LOCATION_READ)
  );
}

export const lacksGuard = (guard: GuardPresence | undefined) =>
  guard === "absent" || guard === "afk" || guard === "vacant";

function assignedGuard(
  online: PlayerPresenceResponse,
  hero: Hero,
  map: EventMapResponseDto,
  world: string,
): GuardPresence {
  if (!map.assignedMembers.length) return "vacant";
  let status: GuardPresence = "absent";

  for (const member of map.assignedMembers) {
    for (const { isAfk, player } of online[member.userId] ?? []) {
      if (!player || player.world !== world) continue;
      const location = player.location;

      if (!location?.mapId) {
        if (!isAfk) status = "unknown";
        continue;
      }

      if (
        location.mapId !== map.mapId ||
        (hero.guardMode !== "ASSIGNED" &&
          !isGuardLevelEligible(hero, player.lvl, location.dropDestroyLevel))
      )
        continue;

      if (!isAfk) return member;

      if (status !== "unknown") status = "afk";
    }
  }

  return status;
}

function mapVisitors(
  online: PlayerPresenceResponse,
  hero: Hero,
  maps: EventMapResponseDto[],
  world: string,
) {
  const coverage: Coverage = new Map(maps.map((map) => [map.mapId, "absent"]));

  for (const id in online) {
    for (const { player, isAfk } of online[id] ?? []) {
      const location = player?.location;

      if (!player || player.world !== world || !location?.mapId) continue;
      const prior = coverage.get(location.mapId);

      if (prior !== "absent" && prior !== "afk") continue;

      if (
        hero.guardMode === "ASSIGNED" ||
        isGuardLevelEligible(hero, player.lvl, location.dropDestroyLevel)
      )
        coverage.set(location.mapId, isAfk ? "afk" : player);
    }
  }

  return coverage;
}

const noSubscription = () => () => {};

export function useGuardPresence(
  { guildId, world }: EventTargetRef,
  hero: Hero,
  maps: EventMapResponseDto[],
  enabled: boolean,
  scope: "guards" | "visitors" = "guards",
) {
  const { socket } = useSocket();

  const includeVisitors =
    scope === "visitors" || hero.guardMode === "AUTOMATIC";

  const observe =
    enabled &&
    (includeVisitors
      ? maps.length > 0
      : maps.some((map) => map.assignedMembers.length > 0));

  const source =
    socket && observe
      ? getPlayersPresenceSource(socket, guildId, world)
      : undefined;

  const select = useShallow(() => {
    const snapshot = source?.getSnapshot();

    if (
      !snapshot?.isCurrent ||
      snapshot.accessState !== "allowed" ||
      !canReadPresenceLocation(
        socket
          ?.getAccessPolicy()
          ?.organizations.find((org) => org.organizationId === guildId),
      )
    )
      return undefined;
    const online = snapshot.onlinePlayers;

    if (includeVisitors) return mapVisitors(online, hero, maps, world);
    const coverage: Coverage = new Map();

    for (const map of maps)
      coverage.set(map.mapId, assignedGuard(online, hero, map, world));

    return coverage;
  });

  return useSyncExternalStore(source?.subscribe ?? noSubscription, () =>
    select(undefined),
  );
}
