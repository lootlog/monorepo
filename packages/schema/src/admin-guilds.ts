import { Schema } from "effect";
import { DiscordGuildSyncStatus } from "./discord.js";
import {
  DateTimeString,
  NonNegativeSafeInteger,
  PageSize,
} from "./http-scalars.js";
import { CapabilitySchema } from "./permissions.js";
import { AdminGuildEntitlement } from "./plans.js";

export const ADMIN_GUILD_STATUSES = [
  "active",
  "suspended",
  "inactive",
] as const;

export const AdminGuildStatus = Schema.Literals(ADMIN_GUILD_STATUSES);

export type AdminGuildStatus = typeof AdminGuildStatus.Type;

export const ADMIN_GUILD_SORTS = ["created", "members"] as const;

export const AdminGuildSort = Schema.Literals(ADMIN_GUILD_SORTS);

export type AdminGuildSort = typeof AdminGuildSort.Type;

export const SuspensionReason = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(500),
);

export const AdminGuildsSearch = Schema.Struct({
  search: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(100))),
  status: Schema.optionalKey(AdminGuildStatus),
  syncStatus: Schema.optionalKey(DiscordGuildSyncStatus),
  missingPermissions: Schema.optionalKey(Schema.Boolean),
  sort: Schema.optionalKey(AdminGuildSort),
  limit: PageSize,
  offset: NonNegativeSafeInteger,
});

export type AdminGuildsSearch = typeof AdminGuildsSearch.Type;

const AdminGuildOwner = Schema.Struct({
  discordId: Schema.String,
  name: Schema.NullOr(Schema.String),
  userId: Schema.NullOr(Schema.String),
});

export const AdminGuild = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.NullOr(Schema.String),
  vanityUrl: Schema.NullOr(Schema.String),
  owner: AdminGuildOwner,
  status: AdminGuildStatus,
  activeMembers: NonNegativeSafeInteger,
  syncStatus: Schema.NullOr(DiscordGuildSyncStatus),
  hasRequiredPermissions: Schema.Boolean,
  createdAt: DateTimeString,
});

export type AdminGuild = typeof AdminGuild.Type;

export const AdminGuildsPage = Schema.Struct({
  organizations: Schema.Array(AdminGuild),
  total: NonNegativeSafeInteger,
});

export type AdminGuildsPage = typeof AdminGuildsPage.Type;

export const AdminGuildsOverview = Schema.Struct({
  total: NonNegativeSafeInteger,
  active: NonNegativeSafeInteger,
  suspended: NonNegativeSafeInteger,
  syncFailing: NonNegativeSafeInteger,
});

export type AdminGuildsOverview = typeof AdminGuildsOverview.Type;

const AdminGuildRole = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  color: Schema.NullOr(Schema.Int),
  position: Schema.NullOr(Schema.Int),
  permissions: Schema.Array(CapabilitySchema),
  levelFrom: Schema.NullOr(Schema.Int),
  levelTo: Schema.NullOr(Schema.Int),
  members: NonNegativeSafeInteger,
});

const AdminGuildDiscord = Schema.Struct({
  status: DiscordGuildSyncStatus,
  hasRequiredPermissions: Schema.Boolean,
  missingPermissions: Schema.Array(Schema.String),
  channelCount: NonNegativeSafeInteger,
  selectableChannelCount: NonNegativeSafeInteger,
  lastAttemptAt: Schema.NullOr(DateTimeString),
  lastSuccessAt: Schema.NullOr(DateTimeString),
  lastError: Schema.NullOr(Schema.String),
});

const AdminGuildNotifications = Schema.Struct({
  pending: NonNegativeSafeInteger,
  failed: NonNegativeSafeInteger,
  blocked: NonNegativeSafeInteger,
  lastError: Schema.NullOr(Schema.String),
});

const GUILD_OPERATOR_ACTIONS = [
  "limits.set",
  "vanity-url.clear",
  "discord-sync.refresh",
  "suspend",
  "resume",
] as const;

export const GuildOperatorAction = Schema.Literals(GUILD_OPERATOR_ACTIONS);

export type GuildOperatorAction = typeof GuildOperatorAction.Type;

export const GuildAuditDetails = Schema.Record(Schema.String, Schema.Json);

export type GuildAuditDetails = typeof GuildAuditDetails.Type;

export const GuildAuditEntry = Schema.Struct({
  id: Schema.String,
  organizationId: Schema.String,
  organizationName: Schema.String,
  actor: Schema.String,
  action: GuildOperatorAction,
  details: Schema.NullOr(GuildAuditDetails),
  createdAt: DateTimeString,
});

export type GuildAuditEntry = typeof GuildAuditEntry.Type;

export const GuildAuditPage = Schema.Struct({
  entries: Schema.Array(GuildAuditEntry),
  total: NonNegativeSafeInteger,
});

export const AdminGuildDetails = Schema.Struct({
  organization: AdminGuild,
  banner: Schema.NullOr(Schema.String),
  suspension: Schema.NullOr(
    Schema.Struct({
      at: DateTimeString,
      reason: Schema.String,
      by: Schema.NullOr(Schema.String),
    }),
  ),
  entitlement: AdminGuildEntitlement,
  publicStatsCardEnabled: Schema.Boolean,
  usage: Schema.Struct({
    inactiveMembers: NonNegativeSafeInteger,
    documents: NonNegativeSafeInteger,
    notificationRules: NonNegativeSafeInteger,
  }),
  discord: Schema.NullOr(AdminGuildDiscord),
  notifications: AdminGuildNotifications,
  roles: Schema.Array(AdminGuildRole),
  audit: Schema.Array(GuildAuditEntry),
});

export type AdminGuildDetails = typeof AdminGuildDetails.Type;

const GUILD_MEMBER_TYPES = ["OWNER", "ADMIN", "USER", "BOT"] as const;

export const AdminGuildMembersSearch = Schema.Struct({
  guildId: Schema.NonEmptyString,
  search: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(100))),
  limit: PageSize,
  offset: NonNegativeSafeInteger,
});

export type AdminGuildMembersSearch = typeof AdminGuildMembersSearch.Type;

const AdminGuildMember = Schema.Struct({
  id: NonNegativeSafeInteger,
  name: Schema.String,
  username: Schema.NullOr(Schema.String),
  discordId: Schema.String,
  userId: Schema.NullOr(Schema.String),
  type: Schema.Literals(GUILD_MEMBER_TYPES),
  active: Schema.Boolean,
  joinedAt: Schema.NullOr(DateTimeString),
  lastDiscordSyncAt: Schema.NullOr(DateTimeString),
});

export const AdminGuildMembersPage = Schema.Struct({
  members: Schema.Array(AdminGuildMember),
  total: NonNegativeSafeInteger,
});

export type AdminGuildMembersPage = typeof AdminGuildMembersPage.Type;

export const AdminUserGuild = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.NullOr(Schema.String),
  status: AdminGuildStatus,
  memberType: Schema.Literals(GUILD_MEMBER_TYPES),
  memberActive: Schema.Boolean,
});

export type AdminUserGuild = typeof AdminUserGuild.Type;
