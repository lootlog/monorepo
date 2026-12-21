import {
  namedForeignKey,
  timestampMs,
  createdAt,
  updatedAt,
  auditTimestamps,
} from "./table-columns.js";
import type { JsonValue } from "#src/database/json";
import {
  BINGO_DEFAULT_BOARD_SIZE,
  BINGO_MAX_BOARD_SIZE,
  BINGO_MIN_BOARD_SIZE,
  type BingoMilestoneNotificationEvent,
  type BingoTileCondition,
} from "@lootlog/schema/bingo";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { guildTable, memberTable, npcTypeEnum } from "./organization.schema.js";

export const bingoBoardModeEnum = pgEnum("BingoBoardMode", ["RACE", "LOCKOUT"]);

export const bingoBoardStatusEnum = pgEnum("BingoBoardStatus", [
  "DRAFT",
  "ACTIVE",
  "FINISHED",
]);

export const bingoTileConditionKindEnum = pgEnum("BingoTileConditionKind", [
  "LOOT",
  "KILL",
  "HERO_SIGHTING",
  "BATTLE",
  "MANUAL",
]);

export const bingoBoardTable = pgTable(
  "BingoBoard",
  {
    id: text("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    world: text("world"),
    mode: bingoBoardModeEnum("mode").default("RACE").notNull(),
    status: bingoBoardStatusEnum("status").default("DRAFT").notNull(),
    size: smallint("size").default(BINGO_DEFAULT_BOARD_SIZE).notNull(),
    pointsPerTile: integer("pointsPerTile").default(1).notNull(),
    pointsPerLine: integer("pointsPerLine").default(5).notNull(),
    firstCompleterBonus: integer("firstCompleterBonus").default(0).notNull(),
    blackoutBonus: integer("blackoutBonus").default(10).notNull(),
    startsAt: timestampMs("startsAt"),
    endsAt: timestampMs("endsAt"),
    createdByMemberId: integer("createdByMemberId"),
    ...auditTimestamps(),
  },
  (table) => [
    index("BingoBoard_guildId_status_updatedAt_idx").on(
      table.guildId,
      table.status,
      table.updatedAt.desc(),
    ),
    index("BingoBoard_status_world_idx").on(table.status, table.world),
    check(
      "BingoBoard_size_check",
      sql`${table.size} BETWEEN ${sql.raw(String(BINGO_MIN_BOARD_SIZE))} AND ${sql.raw(String(BINGO_MAX_BOARD_SIZE))}`,
    ),
    namedForeignKey(
      "BingoBoard_guildId_fkey",
      table.guildId,
      guildTable.id,
      "cascade",
    ),
    namedForeignKey(
      "BingoBoard_createdByMemberId_fkey",
      table.createdByMemberId,
      memberTable.id,
      "set null",
    ),
  ],
);

export const bingoTileTable = pgTable(
  "BingoTile",
  {
    id: text("id").notNull().primaryKey(),
    boardId: text("boardId").notNull(),
    row: smallint("row").notNull(),
    col: smallint("col").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    points: integer("points"),
    conditionKind: bingoTileConditionKindEnum("conditionKind").notNull(),
    condition: jsonb("condition").$type<BingoTileCondition>().notNull(),
    lockedByMemberId: integer("lockedByMemberId"),
    lockedAt: timestampMs("lockedAt"),
    ...auditTimestamps(),
  },
  (table) => [
    uniqueIndex("BingoTile_boardId_row_col_key").on(
      table.boardId,
      table.row,
      table.col,
    ),
    index("BingoTile_boardId_conditionKind_idx").on(
      table.boardId,
      table.conditionKind,
    ),
    check(
      "BingoTile_row_col_bounds_check",
      sql`${table.row} >= 0 AND ${table.row} < ${sql.raw(String(BINGO_MAX_BOARD_SIZE))} AND ${table.col} >= 0 AND ${table.col} < ${sql.raw(String(BINGO_MAX_BOARD_SIZE))}`,
    ),
    namedForeignKey(
      "BingoTile_boardId_fkey",
      table.boardId,
      bingoBoardTable.id,
      "cascade",
    ),
    namedForeignKey(
      "BingoTile_lockedByMemberId_fkey",
      table.lockedByMemberId,
      memberTable.id,
      "set null",
    ),
  ],
);

export const bingoTileProgressTable = pgTable(
  "BingoTileProgress",
  {
    id: serial("id").notNull().primaryKey(),
    boardId: text("boardId").notNull(),
    tileId: text("tileId").notNull(),
    memberId: integer("memberId").notNull(),
    currentCount: integer("currentCount").default(0).notNull(),
    targetCount: integer("targetCount").notNull(),
    completedAt: timestampMs("completedAt"),
    manualOverride: boolean("manualOverride").default(false).notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("BingoTileProgress_tileId_memberId_key").on(
      table.tileId,
      table.memberId,
    ),
    index("BingoTileProgress_boardId_memberId_idx").on(
      table.boardId,
      table.memberId,
    ),
    namedForeignKey(
      "BingoTileProgress_boardId_fkey",
      table.boardId,
      bingoBoardTable.id,
      "cascade",
    ),
    namedForeignKey(
      "BingoTileProgress_tileId_fkey",
      table.tileId,
      bingoTileTable.id,
      "cascade",
    ),
    namedForeignKey(
      "BingoTileProgress_memberId_fkey",
      table.memberId,
      memberTable.id,
      "cascade",
    ),
  ],
);

export const bingoProgressEventTable = pgTable(
  "BingoProgressEvent",
  {
    id: text("id").notNull().primaryKey(),
    boardId: text("boardId").notNull(),
    tileId: text("tileId").notNull(),
    memberId: integer("memberId").notNull(),
    sourceKind: bingoTileConditionKindEnum("sourceKind").notNull(),
    dedupKey: text("dedupKey").notNull(),
    delta: integer("delta").notNull(),
    previousCount: integer("previousCount").notNull(),
    newCount: integer("newCount").notNull(),
    completedTile: boolean("completedTile").default(false).notNull(),
    completedLineCount: integer("completedLineCount").default(0).notNull(),
    summary: text("summary").notNull(),
    metadata: jsonb("metadata").$type<JsonValue>(),
    occurredAt: timestampMs("occurredAt").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("BingoProgressEvent_tileId_memberId_dedupKey_key").on(
      table.tileId,
      table.memberId,
      table.dedupKey,
    ),
    index("BingoProgressEvent_boardId_createdAt_idx").on(
      table.boardId,
      table.createdAt.desc(),
    ),
    namedForeignKey(
      "BingoProgressEvent_boardId_fkey",
      table.boardId,
      bingoBoardTable.id,
      "cascade",
    ),
    namedForeignKey(
      "BingoProgressEvent_tileId_fkey",
      table.tileId,
      bingoTileTable.id,
      "cascade",
    ),
    namedForeignKey(
      "BingoProgressEvent_memberId_fkey",
      table.memberId,
      memberTable.id,
      "cascade",
    ),
  ],
);

export const bingoMilestoneOutboxTable = pgTable(
  "BingoMilestoneOutbox",
  {
    id: serial("id").primaryKey(),
    guildId: text("guildId").notNull(),
    event: jsonb("event").$type<BingoMilestoneNotificationEvent>().notNull(),
    lastAttemptAt: timestampMs("lastAttemptAt"),
    createdAt: createdAt(),
  },
  (table) => [
    namedForeignKey(
      "BingoMilestoneOutbox_guildId_fkey",
      table.guildId,
      guildTable.id,
      "cascade",
    ),
    index("BingoMilestoneOutbox_lastAttemptAt_id_idx").on(
      table.lastAttemptAt.asc().nullsFirst(),
      table.id.asc(),
    ),
  ],
);

export const bingoKillOutboxTable = pgTable(
  "BingoKillOutbox",
  {
    id: serial("id").primaryKey(),
    guildId: text("guildId").notNull(),
    memberId: integer("memberId").notNull(),
    world: text("world").notNull(),
    npcId: integer("npcId").notNull(),
    npcName: text("npcName").notNull(),
    npcType: npcTypeEnum("npcType").notNull(),
    npcLvl: integer("npcLvl").notNull(),
    killedAt: timestampMs("killedAt").notNull(),
    lastAttemptAt: timestampMs("lastAttemptAt"),
    createdAt: createdAt(),
  },
  (table) => [
    namedForeignKey(
      "BingoKillOutbox_guildId_fkey",
      table.guildId,
      guildTable.id,
      "cascade",
    ),
    namedForeignKey(
      "BingoKillOutbox_memberId_fkey",
      table.memberId,
      memberTable.id,
      "cascade",
    ),
    index("BingoKillOutbox_lastAttemptAt_id_idx").on(
      table.lastAttemptAt.asc().nullsFirst(),
      table.id.asc(),
    ),
  ],
);
