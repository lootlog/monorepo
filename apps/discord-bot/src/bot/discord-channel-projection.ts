import type {
  DiscordGuildChannel,
  DiscordGuildSyncState,
  DiscordGuildSyncStatus,
} from "@lootlog/schema/discord";
import {
  ChannelType,
  PermissionsBitField,
  type GuildBasedChannel,
  type GuildMember,
} from "discord.js";
import { REQUIRED_NOTIFICATION_PERMISSIONS } from "./required-notification-permissions.js";

type ChannelPermissionsState = ReturnType<typeof channelPermissionsState>;

export type SyncableGuildChannel = Extract<
  GuildBasedChannel,
  { type: ChannelType.GuildText | ChannelType.GuildAnnouncement }
>;

export type GuildSyncContext = {
  botMember: GuildMember;
  syncedAt: string;
  channels: SyncableGuildChannel[];
  channelPermissions: ChannelPermissionsState[];
};

const isSupportedChannelType = (channelType: ChannelType) =>
  channelType === ChannelType.GuildText ||
  channelType === ChannelType.GuildAnnouncement;

export const isSyncableGuildChannel = (
  channel: GuildBasedChannel,
): channel is SyncableGuildChannel => isSupportedChannelType(channel.type);

const permissionState = (
  permissions: Readonly<PermissionsBitField> | null | undefined,
) => {
  const requiredPermissions: string[] = [];
  const grantedPermissions: string[] = [];
  const missingPermissions: string[] = [];

  for (const permission of REQUIRED_NOTIFICATION_PERMISSIONS) {
    requiredPermissions.push(permission.name);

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

export const channelPermissionsState = (
  channel: GuildBasedChannel,
  botUserId: string,
) => {
  const permissions = channel.permissionsFor(botUserId);

  return {
    canView: permissions?.has(PermissionsBitField.Flags.ViewChannel) ?? false,
    canSend: permissions?.has(PermissionsBitField.Flags.SendMessages) ?? false,
    ...permissionState(permissions),
  };
};

export const unavailableSyncState = (
  guildId: string,
  options?: {
    status?: DiscordGuildSyncStatus;
    lastAttemptAt?: string | null;
    lastError?: string | null;
  },
): DiscordGuildSyncState => {
  const updatedAt = options?.lastAttemptAt ?? new Date().toISOString();

  return {
    guildId,
    status: options?.status ?? "STALE",
    ...permissionState(undefined),
    channelCount: 0,
    selectableChannelCount: 0,
    lastAttemptAt: options?.lastAttemptAt ?? updatedAt,
    lastSuccessAt: null,
    lastError: options?.lastError ?? "Discord sync status is unavailable",
    updatedAt,
  };
};

const syncState = (options: {
  guildId: string;
  botPermissions: Readonly<PermissionsBitField>;
  channelPermissions: ChannelPermissionsState[];
  syncedAt: string;
  status: DiscordGuildSyncStatus;
  lastError?: string | null;
}): DiscordGuildSyncState => ({
  guildId: options.guildId,
  status: options.status,
  ...permissionState(options.botPermissions),
  channelCount: options.channelPermissions.length,
  selectableChannelCount: options.channelPermissions.filter(
    (channel) => channel.hasRequiredPermissions,
  ).length,
  lastAttemptAt: options.syncedAt,
  lastSuccessAt: options.status === "SYNCED" ? options.syncedAt : null,
  lastError: options.lastError ?? null,
  updatedAt: options.syncedAt,
});

export const syncStateFromContext = (
  guildId: string,
  context: GuildSyncContext,
  options?: { status?: DiscordGuildSyncStatus; lastError?: string | null },
) =>
  syncState({
    guildId,
    botPermissions: context.botMember.permissions,
    channelPermissions: context.channelPermissions,
    syncedAt: context.syncedAt,
    status: options?.status ?? "SYNCED",
    lastError: options?.lastError,
  });

export const channelSnapshot = (
  channel: SyncableGuildChannel,
  botUserId: string,
  syncedAt: string,
): DiscordGuildChannel => {
  const permissions = channelPermissionsState(channel, botUserId);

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
    ...permissions,
    lastSyncedAt: syncedAt,
  };
};

export const channelProjectionKey = (channel: SyncableGuildChannel) =>
  JSON.stringify({
    type: channel.type,
    name: channel.name,
    parentId: channel.parentId ?? null,
    position: channel.rawPosition,
    overwrites: Array.from(channel.permissionOverwrites.cache.values())
      .map(
        (overwrite) =>
          `${overwrite.id}:${overwrite.type}:${overwrite.allow.bitfield}:${overwrite.deny.bitfield}`,
      )
      .sort(),
  });
