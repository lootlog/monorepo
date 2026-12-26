import { receivesLootSettings } from "./subscription-policy.js";
import { prepareApiKeyEventVisibility } from "#src/realtime/api-key-event-visibility";
import type { GuildLootEventNpc } from "@lootlog/protocol/loot-events";
import { Schema } from "effect";
import {
  canViewLoot,
  type LootVisibilityNpc,
} from "@lootlog/domain/loot-visibility";
import { Capability } from "@lootlog/schema/permissions";
import {
  BATTLE_RESULTS_FEATURE,
  HERO_RUNS_FEATURE,
  type ServerEvent,
} from "@lootlog/protocol/realtime";
import {
  prepareNpcSourceEvent,
  type PartyGatheringEventSource,
} from "#src/realtime/npc-event-visibility";
import type { UserGuildData } from "#src/guilds/guild";
import type { SessionData } from "#src/realtime/session";

type Event = ServerEvent;

const isString = Schema.is(Schema.String);

const missesFeature = (session: SessionData, type: ServerEvent["type"]) =>
  type === "hero-run.updated" && !session.features?.includes(HERO_RUNS_FEATURE);

export const lootEventVisibilityNpcs = (
  npcs: ReadonlyArray<typeof GuildLootEventNpc.Type>,
): LootVisibilityNpc[] =>
  npcs.map((npc) => ({
    level: npc.lvl ?? null,
    type: isString(npc.type) ? npc.type : null,
  }));

const canReadLootSource = (
  session: SessionData,
  guild: UserGuildData | undefined,
  npcs: readonly LootVisibilityNpc[],
  allowAdministrator: boolean,
): boolean => {
  if (!guild) return false;

  const permissions =
    guild.guild.ownerId === session.discordId
      ? [Capability.OWNER]
      : guild.roles.flatMap((role) => role.permissions);

  if (
    allowAdministrator &&
    permissions.some(
      (permission) =>
        permission === Capability.ADMIN || permission === Capability.OWNER,
    )
  )
    return true;

  return canViewLoot({
    permissions,
    roles: guild.roles.map((role) => ({
      id: role.id,
      levelFrom: role.lvlRangeFrom,
      levelTo: role.lvlRangeTo,
      permissions: role.permissions,
    })),
    npcs,
  });
};

export const eventOrganizationId = (event: Event): string | undefined => {
  if ("organizationId" in event.data) return event.data.organizationId;

  if ("guildId" in event.data) return event.data.guildId;

  if (event.type === "feed.entry") return event.data.guild.id;

  return undefined;
};

export const findEventGuild = (
  session: SessionData,
  organizationId: string | undefined,
): UserGuildData | undefined =>
  organizationId === undefined
    ? undefined
    : session.guilds.find((entry) => entry.guild.id === organizationId);

const isGameSession = (session: SessionData): boolean =>
  session.platform === "game";

const readsLootSnapshots = (session: SessionData): boolean =>
  session.platform === "web-app" && !session.apiKeyAccess;

const canReadLootEvent = (
  session: SessionData,
  guild: UserGuildData | undefined,
  type: "loot.created" | "loot.snapshot" | "loot.share-updated",
  npcs: readonly LootVisibilityNpc[],
): boolean => {
  if (type === "loot.snapshot" && !readsLootSnapshots(session)) return false;

  if (type === "loot.created" && readsLootSnapshots(session)) return false;

  return canReadLootSource(session, guild, npcs, false);
};

const GAME_CLIENT_EVENTS: ReadonlySet<Event["type"]> = new Set([
  "battle-ping.received",
  "loot-split.received",
  "loot-split.auto-accepted",
  "air-tag.map-threat-updated",
  "global-chat.created",
  "global-chat.deleted",
  "global-chat.pinned",
  "global-chat.stats",
]);

const GAME_CLIENT_NPC_EVENTS: ReadonlySet<Event["type"]> = new Set([
  "party-gathering.state-updated",
  "npc-presence.updated",
]);

export const prepareSourceEventVisibility = (
  event: Event,
  sourceNpcs: readonly LootVisibilityNpc[] = [],
  gatheringSource?: PartyGatheringEventSource,
) => {
  if (event.type === "battle.recorded")
    return (session: SessionData) =>
      session.platform === "web-app" &&
      session.apiKeyAccess === undefined &&
      session.features?.includes(BATTLE_RESULTS_FEATURE) === true;

  const canReadApiKey = prepareApiKeyEventVisibility(event);

  const canReadNpc = prepareNpcSourceEvent(event, gatheringSource);

  const npcs =
    event.type === "loot.created" ||
    event.type === "loot.snapshot" ||
    event.type === "loot.share-updated"
      ? lootEventVisibilityNpcs(event.data.npcs)
      : sourceNpcs;

  return (session: SessionData, guild: UserGuildData | undefined): boolean => {
    if (!canReadApiKey(session)) return false;

    if (GAME_CLIENT_EVENTS.has(event.type)) return isGameSession(session);

    if (GAME_CLIENT_NPC_EVENTS.has(event.type) && !isGameSession(session))
      return false;

    if (event.type === "notification.volunteer") return true;

    if (event.type === "kill-stats.changed")
      return session.platform === "web-app" && session.killStats === true;

    if (event.type === "loot-settings.changed")
      return receivesLootSettings(session, event.data.guildId);

    if (event.type === "bingo.updated") return session.bingo === true;

    if (missesFeature(session, event.type)) return false;

    if (!canReadNpc(session, guild)) return false;

    switch (event.type) {
      case "loot.created":
      case "loot.snapshot":
      case "loot.share-updated":
        return canReadLootEvent(session, guild, event.type, npcs);
      case "kills.changed":
      case "feed.entry":
        if (session.platform !== "web-app") return false;

        return canReadLootSource(
          session,
          guild,
          npcs,
          event.type === "kills.changed" || event.data.type === "kill",
        );
      default:
        return true;
    }
  };
};

export const canReadSourceEvent = (
  session: SessionData,
  event: Event,
  sourceNpcs: readonly LootVisibilityNpc[] = [],
): boolean =>
  prepareSourceEventVisibility(event, sourceNpcs)(
    session,
    findEventGuild(session, eventOrganizationId(event)),
  );
