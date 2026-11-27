import { DEFAULT_LOOT_DRAW_EXCLUDED_NPC_TYPES } from "@lootlog/domain/loot-draw";
import { DEFAULT_RESERVATION_SETTINGS } from "@lootlog/domain/reservations";
import type { OrganizationAuditDetails } from "@lootlog/schema/admin-organizations";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const npcTypeEnum = pgEnum("NpcType", [
  "COMMON",
  "ELITE",
  "ELITE2",
  "ELITE3",
  "HERO",
  "EVENT_HERO",
  "TITAN",
  "COLOSSUS",
  "NPC",
  "HERO_TRACKER",
]);

export const permissionEnum = pgEnum("Permission", [
  "OWNER",
  "ADMIN",
  "LOOTLOG_MANAGE",
  "LOOTLOG_ACCESS",
  "LOOTLOG_LOOTS_READ",
  "LOOTLOG_LOOTS_WRITE",
  "LOOTLOG_LOOTS_TITANS_READ",
  "LOOTLOG_LOOTS_HEROES_READ",
  "LOOTLOG_TIMERS_READ",
  "LOOTLOG_TIMERS_WRITE",
  "LOOTLOG_TIMERS_RESET",
  "LOOTLOG_TIMERS_DELETE",
  "LOOTLOG_TIMERS_TITANS_READ",
  "LOOTLOG_TIMERS_HEROES_READ",
  "LOOTLOG_RESERVATIONS_READ",
  "LOOTLOG_RESERVATIONS_WRITE",
  "LOOTLOG_MEMBERS_READ",
  "LOOTLOG_CHAT_READ",
  "LOOTLOG_CHAT_WRITE",
  "LOOTLOG_CHAT_TITANS_READ",
  "LOOTLOG_CHAT_HEROES_READ",
  "LOOTLOG_NOTIFICATIONS_READ",
  "LOOTLOG_NOTIFICATIONS_SEND",
  "LOOTLOG_NOTIFICATIONS_TITANS_READ",
  "LOOTLOG_NOTIFICATIONS_HEROES_READ",
  "LOOTLOG_EVENTS_MANAGE",
  "LOOTLOG_EVENTS_READ",
  "LOOTLOG_EVENTS_WRITE",
  "LOOTLOG_ONLINE_PLAYERS_READ",
  "LOOTLOG_DOCS_READ",
  "LOOTLOG_DOCS_WRITE",
  "LOOTLOG_LOOTS_ARCHIVE",
  "LOOTLOG_PRESENCE_LOCATION_READ",
  "LOOTLOG_HERO_SIGHTINGS_READ",
  "LOOTLOG_HERO_SIGHTINGS_WRITE",
]);

export const memberTypeEnum = pgEnum("MemberType", [
  "OWNER",
  "ADMIN",
  "USER",
  "BOT",
]);

export const refreshJobStatusEnum = pgEnum("RefreshJobStatus", [
  "PENDING",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
]);

export const discordGuildSyncStatusEnum = pgEnum("DiscordGuildSyncStatus", [
  "SYNCED",
  "SYNCING",
  "FAILED",
  "STALE",
  "NOT_FOUND",
]);

export const guildTable = pgTable(
  "Guild",
  {
    id: text("id").notNull().primaryKey(),
    name: text("name").notNull(),
    icon: text("icon"),
    banner: text("banner"),
    ownerId: text("ownerId").notNull(),
    vanityUrl: text("vanityUrl"),
    notificationRuleLimit: integer("notificationRuleLimit")
      .default(20)
      .notNull(),
    publicStatsCardEnabled: boolean("publicStatsCardEnabled")
      .default(false)
      .notNull(),
    reservationMaxDurationMinutes: integer("reservationMaxDurationMinutes")
      .default(DEFAULT_RESERVATION_SETTINGS.reservationMaxDurationMinutes)
      .notNull(),
    reservationMinDurationMinutes: integer("reservationMinDurationMinutes")
      .default(DEFAULT_RESERVATION_SETTINGS.reservationMinDurationMinutes)
      .notNull(),
    reservationTimeGranularityMinutes: integer(
      "reservationTimeGranularityMinutes",
    )
      .default(DEFAULT_RESERVATION_SETTINGS.reservationTimeGranularityMinutes)
      .notNull(),
    reservationMaxAdvanceDays: integer("reservationMaxAdvanceDays")
      .default(DEFAULT_RESERVATION_SETTINGS.reservationMaxAdvanceDays)
      .notNull(),
    reservationActiveLimitPerSpot: integer("reservationActiveLimitPerSpot")
      .default(DEFAULT_RESERVATION_SETTINGS.reservationActiveLimitPerSpot)
      .notNull(),
    documentLimit: integer("documentLimit").default(50).notNull(),
    lootDrawExcludedNpcTypes: npcTypeEnum("lootDrawExcludedNpcTypes")
      .array()
      .default([...DEFAULT_LOOT_DRAW_EXCLUDED_NPC_TYPES])
      .notNull(),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
    active: boolean("active").default(true).notNull(),
    suspendedAt: timestamp("suspendedAt", { mode: "date", precision: 3 }),
    suspendedReason: text("suspendedReason"),
    suspendedBy: text("suspendedBy"),
  },
  (table) => [
    check(
      "Guild_suspension_reason_check",
      sql`(${table["suspendedAt"]} IS NULL) = (${table["suspendedReason"]} IS NULL)`,
    ),
    check(
      "Guild_vanityUrl_not_id_like_check",
      sql`${table["vanityUrl"]} <> '' AND ${table["vanityUrl"]} !~ '^[0-9]+$'`,
    ),
    uniqueIndex("Guild_vanityUrl_key").on(table["vanityUrl"]),
    index("Guild_ownerId_idx").on(table["ownerId"]),
  ],
);

export const roleTable = pgTable(
  "Role",
  {
    id: text("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    name: text("name").notNull(),
    color: integer("color"),
    position: integer("position"),
    permissions: permissionEnum("permissions")
      .array()
      .default(sql`'{}'::"Permission"[]`)
      .notNull(),
    lvlRangeFrom: integer("lvlRangeFrom").default(0),
    lvlRangeTo: integer("lvlRangeTo").default(500),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [
    uniqueIndex("Role_id_guildId_key").on(table["id"], table["guildId"]),
    index("Role_guildId_idx").on(table["guildId"]),
    foreignKey({
      columns: [table["guildId"]],
      foreignColumns: [guildTable["id"]],
      name: "Role_guildId_fkey",
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
  ],
);

export const memberTable = pgTable(
  "Member",
  {
    id: serial("id").notNull().primaryKey(),
    userId: text("userId").notNull(),
    guildId: text("guildId").notNull(),
    type: memberTypeEnum("type").default("USER").notNull(),
    name: text("name").notNull(),
    discordDisplayName: text("discordDisplayName"),
    username: text("username"),
    avatar: text("avatar"),
    globalAvatar: text("globalAvatar"),
    banner: text("banner"),
    joinedAt: timestamp("joinedAt", { mode: "date", precision: 3 }),
    active: boolean("active").default(true).notNull(),
    globalUserId: text("globalUserId"),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
    lastDiscordSyncAt: timestamp("lastDiscordSyncAt", {
      mode: "date",
      precision: 3,
    }),
    lastDiscordAttemptAt: timestamp("lastDiscordAttemptAt", {
      mode: "date",
      precision: 3,
    }),
    lastDiscordStatus: text("lastDiscordStatus"),
  },
  (table) => [
    uniqueIndex("Member_userId_guildId_key").on(
      table["userId"],
      table["guildId"],
    ),
    index("Member_guildId_id_idx").on(table["guildId"], table["id"]),
    index("Member_globalUserId_guildId_active_idx").on(
      table["globalUserId"],
      table["guildId"],
      table["active"],
    ),
    foreignKey({
      columns: [table["guildId"]],
      foreignColumns: [guildTable["id"]],
      name: "Member_guildId_fkey",
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
  ],
);

export const memberSyncDeliveryTable = pgTable("MemberSyncDelivery", {
  memberId: integer("memberId")
    .primaryKey()
    .references(() => memberTable.id, { onDelete: "cascade" }),
  permissionsChanged: boolean("permissionsChanged").notNull(),
  version: integer("version").default(1).notNull(),
  claimedUntil: timestamp("claimedUntil", { mode: "date", precision: 3 }),
  createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
    .defaultNow()
    .notNull(),
});

export const discordGuildChannelSnapshotTable = pgTable(
  "DiscordGuildChannelSnapshot",
  {
    id: serial("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    channelId: text("channelId").notNull(),
    name: text("name").notNull(),
    channelType: text("channelType").notNull(),
    parentId: text("parentId"),
    position: integer("position").notNull(),
    active: boolean("active").default(true).notNull(),
    canView: boolean("canView").default(true).notNull(),
    canSend: boolean("canSend").default(true).notNull(),
    hasRequiredPermissions: boolean("hasRequiredPermissions")
      .default(false)
      .notNull(),
    requiredPermissions: text("requiredPermissions")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    grantedPermissions: text("grantedPermissions")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    missingPermissions: text("missingPermissions")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    lastSyncedAt: timestamp("lastSyncedAt", {
      mode: "date",
      precision: 3,
    }).notNull(),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [
    uniqueIndex("DiscordGuildChannelSnapshot_guildId_channelId_key").on(
      table["guildId"],
      table["channelId"],
    ),
    foreignKey({
      columns: [table["guildId"]],
      foreignColumns: [guildTable["id"]],
      name: "DiscordGuildChannelSnapshot_guildId_fkey",
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
  ],
);

export const discordGuildSyncStateTable = pgTable(
  "DiscordGuildSyncState",
  {
    guildId: text("guildId").notNull().primaryKey(),
    status: discordGuildSyncStatusEnum("status").default("STALE").notNull(),
    hasRequiredPermissions: boolean("hasRequiredPermissions")
      .default(false)
      .notNull(),
    requiredPermissions: text("requiredPermissions")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    grantedPermissions: text("grantedPermissions")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    missingPermissions: text("missingPermissions")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    channelCount: integer("channelCount").default(0).notNull(),
    selectableChannelCount: integer("selectableChannelCount")
      .default(0)
      .notNull(),
    lastAttemptAt: timestamp("lastAttemptAt", { mode: "date", precision: 3 }),
    lastSuccessAt: timestamp("lastSuccessAt", { mode: "date", precision: 3 }),
    lastError: text("lastError"),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table["guildId"]],
      foreignColumns: [guildTable["id"]],
      name: "DiscordGuildSyncState_guildId_fkey",
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
  ],
);

export const memberRefreshJobTable = pgTable(
  "MemberRefreshJob",
  {
    id: serial("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    requestedBy: text("requestedBy").notNull(),
    status: refreshJobStatusEnum("status").default("PENDING").notNull(),
    totalMembers: integer("totalMembers").default(0).notNull(),
    processedMembers: integer("processedMembers").default(0).notNull(),
    failedMembers: integer("failedMembers").default(0).notNull(),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
    completedAt: timestamp("completedAt", { mode: "date", precision: 3 }),
  },
  (table) => [index("MemberRefreshJob_guildId_idx").on(table["guildId"])],
);

export const memberToRoleTable = pgTable(
  "_MemberToRole",
  { A: integer("A").notNull(), B: text("B").notNull() },
  (table) => [
    primaryKey({ columns: [table.A, table.B], name: "_MemberToRole_AB_pkey" }),
    index("_MemberToRole_B_index").on(table.B),
    foreignKey({
      columns: [table.A],
      foreignColumns: [memberTable.id],
      name: "_MemberToRole_A_fkey",
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
    foreignKey({
      columns: [table.B],
      foreignColumns: [roleTable.id],
      name: "_MemberToRole_B_fkey",
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
  ],
);

export const organizationOperatorActionEnum = pgEnum(
  "OrganizationOperatorAction",
  [
    "limits.set",
    "vanity-url.clear",
    "discord-sync.refresh",
    "suspend",
    "resume",
  ],
);

export const organizationOperatorAuditTable = pgTable(
  "OrganizationOperatorAudit",
  {
    id: serial("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    operatorUserId: text("operatorUserId").notNull(),
    operatorName: text("operatorName").notNull(),
    action: organizationOperatorActionEnum("action").notNull(),
    details: jsonb("details").$type<OrganizationAuditDetails>(),
    createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("OrganizationOperatorAudit_guildId_createdAt_idx").on(
      table["guildId"],
      table["createdAt"].desc(),
    ),
    index("OrganizationOperatorAudit_createdAt_idx").on(
      table["createdAt"].desc(),
    ),
    foreignKey({
      columns: [table["guildId"]],
      foreignColumns: [guildTable["id"]],
      name: "OrganizationOperatorAudit_guildId_fkey",
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
  ],
);

export const guildWrappedTable = pgTable(
  "GuildWrapped",
  {
    guildId: text("guildId")
      .notNull()
      .references(() => guildTable.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    year: integer("year").notNull(),
    visibilityKey: text("visibilityKey").notNull(),
    payload: jsonb("payload").notNull(),
    computedAt: timestamp("computedAt", {
      mode: "date",
      precision: 3,
      withTimezone: true,
    }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.guildId, table.year, table.visibilityKey],
      name: "GuildWrapped_pkey",
    }),
  ],
);
