import type { ServerEvent } from "@lootlog/protocol/realtime";
import { Option, Schema } from "effect";
import type { SessionData } from "./session.js";

const SharedRoom = Schema.Struct({
  room: Schema.Struct({ guildIds: Schema.Array(Schema.String) }),
});

const readSharedRoom = Schema.decodeUnknownOption(SharedRoom);

export function prepareApiKeyEventVisibility(event: ServerEvent) {
  const room =
    event.type === "party-ready-room.updated"
      ? readSharedRoom(event.data.payload)
      : Option.none();

  return (session: SessionData): boolean => {
    const access = session.apiKeyAccess;

    if (!access) return true;

    const allowed = (id: string) =>
      access.guildIds.includes(id) &&
      session.guilds.some(({ guild }) => guild.id === id);

    switch (event.type) {
      case "session.joined":
      case "permissions.updated":
        return event.data.guildIds.every((id) => access.guildIds.includes(id));
      case "notification.volunteer":
      case "party-gathering.state-updated":
        return false;
      case "reservation.changed":
        return (
          allowed(event.data.sourceGuildId) &&
          event.data.audienceGuildIds.every(allowed)
        );
      case "party-ready-room.updated": {
        return (
          allowed(event.data.guildId) &&
          Option.isSome(room) &&
          room.value.room.guildIds.every(allowed)
        );
      }

      case "feed.entry":
        return allowed(event.data.guild.id);
      case "map-ping.received":
      case "battle-ping.received":
      case "loot-split.received":
      case "loot-split.auto-accepted":
        return true;
      default:
        return "guildId" in event.data && allowed(event.data.guildId);
    }
  };
}
