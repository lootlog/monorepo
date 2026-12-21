import {
  namedForeignKey,
  timestampMs,
  createdAt,
  auditTimestamps,
} from "./table-columns.js";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
} from "drizzle-orm/pg-core";
import { guildTable, memberTable } from "./organization.schema.js";
import { playerSnapshotTable } from "./loot.schema.js";

export const timerHistoryActionEnum = pgEnum("TimerHistoryAction", [
  "CREATE",
  "RESET",
  "DELETE",
  "RESTORE",
]);

export const timerTable = pgTable(
  "Timer",
  {
    createdById: integer("createdById").notNull(),
    guildId: text("guildId").notNull(),
    npcId: integer("npcId").notNull(),
    timerKey: text("timerKey").notNull(),
    world: text("world").notNull(),
    minSpawnTime: timestampMs("minSpawnTime").notNull(),
    maxSpawnTime: timestampMs("maxSpawnTime").notNull(),
    latestRespBaseSeconds: integer("latestRespBaseSeconds")
      .default(0)
      .notNull(),
    latestRespawnRandomness: integer("latestRespawnRandomness")
      .default(0)
      .notNull(),
    tempId: text("tempId"),
    wasReset: boolean("wasReset").default(false).notNull(),
    npc: jsonb("npc").notNull(),
    windowOpenedAt: timestampMs("windowOpenedAt"),
    entranceClosesAt: timestampMs("entranceClosesAt"),
    actorCharacterSnapshotId: integer("actorCharacterSnapshotId"),
    actorCharacterLvl: integer("actorCharacterLvl"),
    deletedAt: timestampMs("deletedAt"),
    ...auditTimestamps(),
  },
  (table) => [
    primaryKey({
      columns: [table.guildId, table.world, table.timerKey],
      name: "Timer_pkey",
    }),
    index("Timer_guildId_world_deletedAt_maxSpawnTime_idx").on(
      table.guildId,
      table.world,
      table.deletedAt,
      table.maxSpawnTime,
    ),
    index("Timer_world_guildId_idx").on(table.world, table.guildId),
    index("Timer_createdById_idx").on(table.createdById),
    index("Timer_actorCharacterSnapshotId_idx").on(
      table.actorCharacterSnapshotId,
    ),
    namedForeignKey(
      "Timer_createdById_fkey",
      table.createdById,
      memberTable.id,
      "restrict",
    ),
    namedForeignKey(
      "Timer_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
    namedForeignKey(
      "Timer_actorCharacterSnapshotId_fkey",
      table.actorCharacterSnapshotId,
      playerSnapshotTable.id,
      "set null",
    ),
  ],
);

export const timerHistoryEntryTable = pgTable(
  "TimerHistoryEntry",
  {
    id: serial("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    world: text("world").notNull(),
    timerKey: text("timerKey").notNull(),
    npcId: integer("npcId").notNull(),
    npc: jsonb("npc").notNull(),
    action: timerHistoryActionEnum("action").notNull(),
    actorMemberId: integer("actorMemberId").notNull(),
    actorCharacterSnapshotId: integer("actorCharacterSnapshotId"),
    actorCharacterLvl: integer("actorCharacterLvl"),
    minSpawnTime: timestampMs("minSpawnTime"),
    maxSpawnTime: timestampMs("maxSpawnTime"),
    latestRespBaseSeconds: integer("latestRespBaseSeconds"),
    latestRespawnRandomness: integer("latestRespawnRandomness"),
    wasReset: boolean("wasReset"),
    windowOpenedAt: timestampMs("windowOpenedAt"),
    timerCreatedById: integer("timerCreatedById"),
    timerActorCharacterSnapshotId: integer("timerActorCharacterSnapshotId"),
    timerActorCharacterLvl: integer("timerActorCharacterLvl"),
    createdAt: createdAt(),
  },
  (table) => [
    index("TimerHistoryEntry_guildId_world_timerKey_createdAt_idx").on(
      table.guildId,
      table.world,
      table.timerKey,
      table.createdAt,
    ),
    index("TimerHistoryEntry_guildId_world_createdAt_idx").on(
      table.guildId,
      table.world,
      table.createdAt,
    ),
    index("TimerHistoryEntry_actorMemberId_idx").on(table.actorMemberId),
    index("TimerHistoryEntry_actorCharacterSnapshotId_idx").on(
      table.actorCharacterSnapshotId,
    ),
    index("TimerHistoryEntry_timerCreatedById_idx").on(table.timerCreatedById),
    index("TimerHistoryEntry_timerActorCharacterSnapshotId_idx").on(
      table.timerActorCharacterSnapshotId,
    ),
    namedForeignKey(
      "TimerHistoryEntry_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
    namedForeignKey(
      "TimerHistoryEntry_actorMemberId_fkey",
      table.actorMemberId,
      memberTable.id,
      "restrict",
    ),
    namedForeignKey(
      "TimerHistoryEntry_actorCharacterSnapshotId_fkey",
      table.actorCharacterSnapshotId,
      playerSnapshotTable.id,
      "set null",
    ),
    namedForeignKey(
      "TimerHistoryEntry_timerCreatedById_fkey",
      table.timerCreatedById,
      memberTable.id,
      "set null",
    ),
    namedForeignKey(
      "TimerHistoryEntry_timerActorCharacterSnapshotId_fkey",
      table.timerActorCharacterSnapshotId,
      playerSnapshotTable.id,
      "set null",
    ),
  ],
);
