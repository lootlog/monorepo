import type {
  BasicPresence,
  PresenceWithLocation,
} from "@lootlog/client/realtime";
import type { PlayerPresence, PresenceDelta } from "@/lib/gateway-client";

export const toPlayerPresence = (
  presence: BasicPresence | PresenceWithLocation,
): PlayerPresence | undefined => {
  if (!presence.character) return undefined;
  const location = "location" in presence ? presence.location : undefined;

  return {
    ...presence.character,
    userId: presence.userId,
    margonemAccountVerified: presence.confidence === "verified",
    dropDestroyLevel: location?.dropDestroyLevel,
    mapId: location?.mapId,
    x: location?.x,
    y: location?.y,
    mapName: location?.map,
    isAfk: presence.isAfk,
    updatedAt: presence.lastSeen,
    sessionId: presence.sessionId,
  };
};

export const applyGamePresenceUpdates = (
  previous: Map<string, PlayerPresence[]>,
  changes: PresenceDelta["changes"],
): Map<string, PlayerPresence[]> => {
  let next = previous;

  for (const change of changes) {
    if (change.action === "upsert" && change.presence.platform !== "game")
      continue;
    const session = change.action === "upsert" ? change.presence : change;
    const discordId = session.discordId ?? session.userId;
    const sessions = next.get(discordId) ?? [];

    let updated: PlayerPresence[];

    if (change.action === "remove" || change.presence.status === "offline") {
      updated = sessions.filter(
        (player) => player.sessionId !== session.sessionId,
      );

      if (updated.length === sessions.length) continue;
    } else {
      const player = toPlayerPresence(change.presence);

      if (!player) continue;

      const index = sessions.findIndex(
        (existing) => existing.sessionId === player.sessionId,
      );

      updated = [...sessions];

      if (index === -1) updated.push(player);
      else updated[index] = player;
    }

    if (next === previous) next = new Map(previous);

    if (updated.length) next.set(discordId, updated);
    else next.delete(discordId);
  }

  return next;
};

export const mapMemberGamePresenceByDiscordId = (
  players: Record<string, PlayerPresence[]> | undefined,
): Map<string, PlayerPresence[]> => {
  const presenceByDiscordId: Map<string, PlayerPresence[]> = new Map();

  for (const [discordId, presence] of Object.entries(players ?? {})) {
    if (presence.length > 0) {
      presenceByDiscordId.set(discordId, presence);
    }
  }

  return presenceByDiscordId;
};
