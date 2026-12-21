import {
  namedForeignKey,
  timestampMs,
  createdAt,
  auditTimestamps,
} from "./table-columns.js";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { professionEnum, playerSnapshotTable } from "./loot.schema.js";
import { guildTable, memberTable } from "./organization.schema.js";

export const heroSightingStateEnum = pgEnum("HeroSightingState", [
  "ROAMING",
  "SPAWNING",
]);

export const heroSightingCloseReasonEnum = pgEnum("HeroSightingCloseReason", [
  "KILLED",
  "PROBABLY_KILLED",
  "WITHDRAWN",
]);

export const heroSightingTable = pgTable(
  "HeroSighting",
  {
    id: serial("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    world: text("world").notNull(),
    heroKey: text("heroKey").notNull(),
    heroName: text("heroName").notNull(),
    heroLvl: integer("heroLvl").notNull(),
    heroProf: professionEnum("heroProf"),
    state: heroSightingStateEnum("state").notNull(),
    mapName: text("mapName").notNull(),
    manual: boolean("manual").notNull().default(false),
    firstSeenAt: timestampMs("firstSeenAt").notNull(),
    lastSeenAt: timestampMs("lastSeenAt").notNull(),
    spawnedAt: timestampMs("spawnedAt"),
    detectedById: integer("detectedById").notNull(),
    detectorCharacterSnapshotId: integer("detectorCharacterSnapshotId"),
    detectorCharacterLvl: integer("detectorCharacterLvl"),
    lastSeenById: integer("lastSeenById").notNull(),
    closedAt: timestampMs("closedAt"),
    closeReason: heroSightingCloseReasonEnum("closeReason"),
    ...auditTimestamps(),
  },
  (table) => [
    uniqueIndex("HeroSighting_open_guildId_world_heroKey_key")
      .on(table.guildId, table.world, table.heroKey)
      .where(sql`${table.closedAt} IS NULL`),
    index("HeroSighting_guildId_world_heroKey_id_idx").on(
      table.guildId,
      table.world,
      table.heroKey,
      table.id,
    ),
    index("HeroSighting_guildId_world_lastSeenAt_idx").on(
      table.guildId,
      table.world,
      table.lastSeenAt,
    ),
    index("HeroSighting_detectedById_idx").on(table.detectedById),
    index("HeroSighting_lastSeenById_idx").on(table.lastSeenById),
    index("HeroSighting_detectorCharacterSnapshotId_idx").on(
      table.detectorCharacterSnapshotId,
    ),
    check(
      "HeroSighting_closed_check",
      sql`(${table.closedAt} IS NULL) = (${table.closeReason} IS NULL)`,
    ),
    namedForeignKey(
      "HeroSighting_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
    namedForeignKey(
      "HeroSighting_detectedById_fkey",
      table.detectedById,
      memberTable.id,
      "restrict",
    ),
    namedForeignKey(
      "HeroSighting_lastSeenById_fkey",
      table.lastSeenById,
      memberTable.id,
      "restrict",
    ),
    namedForeignKey(
      "HeroSighting_detectorCharacterSnapshotId_fkey",
      table.detectorCharacterSnapshotId,
      playerSnapshotTable.id,
      "set null",
    ),
  ],
);

export const heroSightingClaimTable = pgTable(
  "HeroSightingClaim",
  {
    sightingId: integer("sightingId").notNull(),
    memberId: integer("memberId").notNull(),
    characterSnapshotId: integer("characterSnapshotId"),
    characterLvl: integer("characterLvl"),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({
      columns: [table.sightingId, table.memberId],
      name: "HeroSightingClaim_pkey",
    }),
    index("HeroSightingClaim_memberId_idx").on(table.memberId),
    index("HeroSightingClaim_characterSnapshotId_idx").on(
      table.characterSnapshotId,
    ),
    namedForeignKey(
      "HeroSightingClaim_sightingId_fkey",
      table.sightingId,
      heroSightingTable.id,
      "cascade",
    ),
    namedForeignKey(
      "HeroSightingClaim_memberId_fkey",
      table.memberId,
      memberTable.id,
      "restrict",
    ),
    namedForeignKey(
      "HeroSightingClaim_characterSnapshotId_fkey",
      table.characterSnapshotId,
      playerSnapshotTable.id,
      "set null",
    ),
  ],
);
