import type { PatrolSnapshot } from "@lootlog/protocol/realtime";
import type { PlayerPresence } from "@/lib/gateway-client";
import type { EventMap } from "@/lib/api/event-types";

type RecordIdentity = { kind: string; name: string; userId: string };

export function patrolPositions(
  active: Pick<EventMap, "mapId" | "assignedMembers">,
  world: string,
  presence: Map<string, PlayerPresence[]>,
  records: readonly RecordIdentity[],
  positions?: (typeof PatrolSnapshot.Type)["positions"],
) {
  const assigned = new Set(
    active.assignedMembers.map((member) => member.userId),
  );

  const latest = new Map(positions?.map((point) => [point.sessionId, point]));
  const runners = records.filter((record) => record.kind === "runner");

  return [...presence.entries()].flatMap(([discordId, players]) =>
    players.flatMap((player) => {
      if (
        player.isAfk ||
        player.world !== world ||
        player.mapId !== active.mapId ||
        player.x === undefined ||
        player.y === undefined
      )
        return [];

      const running = runners.some(
        (record) =>
          record.userId === player.userId && record.name === player.name,
      );

      const current = running ? latest.get(player.sessionId) : undefined;

      return assigned.has(discordId) || running
        ? [
            {
              x: current?.x ?? player.x,
              y: current?.y ?? player.y,
              name: player.name,
              id: player.sessionId,
            },
          ]
        : [];
    }),
  );
}
