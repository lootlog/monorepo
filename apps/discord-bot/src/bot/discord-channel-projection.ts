import type {
  DiscordGuildChannel,
  DiscordGuildSyncState,
} from "@lootlog/schema/discord";
import {
  ChannelType,
  PermissionsBitField,
  type GuildBasedChannel,
  type GuildMember,
} from "discord.js";
import { REQUIRED_NOTIFICATION_PERMISSIONS } from "./required-notification-permissions.js";

const requiredMask = REQUIRED_NOTIFICATION_PERMISSIONS.reduce(
  (mask, permission) => mask | permission.flag,
  0n,
);

const requiredPermissions = REQUIRED_NOTIFICATION_PERMISSIONS.map(
  ({ name }) => name,
);

export type SyncableGuildChannel = Extract<
  GuildBasedChannel,
  { type: ChannelType.GuildText | ChannelType.GuildAnnouncement }
>;

export const isSyncableGuildChannel = (
  channel: GuildBasedChannel,
): channel is SyncableGuildChannel =>
  channel.type === ChannelType.GuildText ||
  channel.type === ChannelType.GuildAnnouncement;

const permissionState = (
  permissions: Readonly<PermissionsBitField> | null | undefined,
) => {
  const grantedPermissions: string[] = [];
  const missingPermissions: string[] = [];

  for (const permission of REQUIRED_NOTIFICATION_PERMISSIONS) {
    if (permissions?.has(permission.flag)) {
      grantedPermissions.push(permission.name);
    } else {
      missingPermissions.push(permission.name);
    }
  }

  return {
    hasRequiredPermissions: missingPermissions.length === 0,
    requiredPermissions,
    grantedPermissions,
    missingPermissions,
  };
};

export const unavailableSyncState = (
  guildId: string,
  updatedAt: string,
): DiscordGuildSyncState => ({
  guildId,
  status: "NOT_FOUND",
  ...permissionState(undefined),
  channelCount: 0,
  selectableChannelCount: 0,
  lastAttemptAt: updatedAt,
  lastSuccessAt: null,
  lastError: "Guild not found by Discord bot",
  updatedAt,
});

export const syncState = (
  member: GuildMember,
  syncedAt: string,
  channelCount: number,
  selectableChannelCount: number,
  status: "SYNCED" | "STALE" = "SYNCED",
): DiscordGuildSyncState => ({
  guildId: member.guild.id,
  status,
  ...permissionState(member.permissions),
  channelCount,
  selectableChannelCount,
  lastAttemptAt: syncedAt,
  lastSuccessAt: status === "SYNCED" ? syncedAt : null,
  lastError: null,
  updatedAt: syncedAt,
});

export const cachedGuildState = (
  member: GuildMember,
  syncedAt: string,
  change?: { id: string; snapshot?: DiscordGuildChannel },
) => {
  let total = change?.snapshot ? 1 : 0;
  let selectable = change?.snapshot?.hasRequiredPermissions ? 1 : 0;

  for (const channel of member.guild.channels.cache.values()) {
    if (channel.id === change?.id || !isSyncableGuildChannel(channel)) continue;
    total++;

    if (channel.permissionsFor(member.user.id)?.has(requiredMask)) selectable++;
  }

  return syncState(
    member,
    syncedAt,
    total,
    selectable,
    change ? "SYNCED" : "STALE",
  );
};

export const channelSnapshot = (
  channel: SyncableGuildChannel,
  botUserId: string,
  syncedAt: string,
): DiscordGuildChannel => {
  const permissions = channel.permissionsFor(botUserId);

  return {
    guildId: channel.guild.id,
    channelId: channel.id,
    name: channel.name,
    channelType:
      channel.type === ChannelType.GuildAnnouncement
        ? "GuildAnnouncement"
        : "GuildText",
    parentId: channel.parentId ?? null,
    position: channel.rawPosition,
    active: true,
    canView: permissions?.has(PermissionsBitField.Flags.ViewChannel) ?? false,
    canSend: permissions?.has(PermissionsBitField.Flags.SendMessages) ?? false,
    ...permissionState(permissions),
    lastSyncedAt: syncedAt,
  };
};

export const sameChannelProjection = (
  before: SyncableGuildChannel,
  after: SyncableGuildChannel,
) => {
  if (
    before.type !== after.type ||
    before.name !== after.name ||
    before.parentId !== after.parentId ||
    before.rawPosition !== after.rawPosition
  )
    return false;
  const previous = before.permissionOverwrites.cache;
  const current = after.permissionOverwrites.cache;

  return (
    previous.size === current.size &&
    previous.every((overwrite, id) => {
      const next = current.get(id);

      return (
        next?.type === overwrite.type &&
        next.allow.bitfield === overwrite.allow.bitfield &&
        next.deny.bitfield === overwrite.deny.bitfield
      );
    })
  );
};
