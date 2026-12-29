import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { guildTable, memberTable } from "./organization.schema.js";
import {
  auditTimestamps,
  namedForeignKey,
  timestampMs,
} from "./table-columns.js";

export const heroRunOutcomeEnum = pgEnum("HeroRunOutcome", [
  "EMPTY",
  "FOUND",
  "INTERRUPTED",
  "KILLED",
]);

export type HeroRunMap = { readonly mapId: number; readonly name: string };

export const heroRunTable = pgTable(
  "HeroRun",
  {
    id: serial("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    world: text("world").notNull(),
    heroKey: text("heroKey").notNull(),
    heroName: text("heroName").notNull(),
    heroLvl: integer("heroLvl").notNull(),
    maps: jsonb("maps").$type<readonly HeroRunMap[]>().notNull(),
    startedAt: timestampMs("startedAt").notNull(),
    lastActivityAt: timestampMs("lastActivityAt").notNull(),
    endedAt: timestampMs("endedAt"),
    outcome: heroRunOutcomeEnum("outcome"),
    foundById: integer("foundById"),
    scored: boolean("scored").notNull().default(false),
    revision: integer("revision").notNull().default(1),
    ...auditTimestamps(),
  },
  (table) => [
    uniqueIndex("HeroRun_open_guildId_world_heroKey_key")
      .on(table.guildId, table.world, table.heroKey)
      .where(sql`${table.endedAt} IS NULL`),
    index("HeroRun_guildId_world_heroKey_id_idx").on(
      table.guildId,
      table.world,
      table.heroKey,
      table.id,
    ),
    index("HeroRun_guildId_world_endedAt_idx").on(
      table.guildId,
      table.world,
      table.endedAt,
    ),
    index("HeroRun_foundById_idx").on(table.foundById),
    check(
      "HeroRun_ended_check",
      sql`(${table.endedAt} IS NULL) = (${table.outcome} IS NULL)`,
    ),
    namedForeignKey(
      "HeroRun_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
    namedForeignKey(
      "HeroRun_foundById_fkey",
      table.foundById,
      memberTable.id,
      "restrict",
    ),
  ],
);

export const heroRunMemberTable = pgTable(
  "HeroRunMember",
  {
    runId: integer("runId").notNull(),
    memberId: integer("memberId").notNull(),
    joinedAt: timestampMs("joinedAt").notNull(),
    leftAt: timestampMs("leftAt"),
    visitedMaps: integer("visitedMaps").notNull().default(0),
  },
  (table) => [
    primaryKey({
      columns: [table.runId, table.memberId],
      name: "HeroRunMember_pkey",
    }),
    index("HeroRunMember_memberId_idx").on(table.memberId),
    namedForeignKey(
      "HeroRunMember_runId_fkey",
      table.runId,
      heroRunTable.id,
      "cascade",
    ),
    namedForeignKey(
      "HeroRunMember_memberId_fkey",
      table.memberId,
      memberTable.id,
      "restrict",
    ),
  ],
);

export const heroRunVisitTable = pgTable(
  "HeroRunVisit",
  {
    runId: integer("runId").notNull(),
    mapId: integer("mapId").notNull(),
    memberId: integer("memberId").notNull(),
    visitedAt: timestampMs("visitedAt").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.runId, table.mapId],
      name: "HeroRunVisit_pkey",
    }),
    index("HeroRunVisit_memberId_idx").on(table.memberId),
    namedForeignKey(
      "HeroRunVisit_runId_fkey",
      table.runId,
      heroRunTable.id,
      "cascade",
    ),
    namedForeignKey(
      "HeroRunVisit_memberId_fkey",
      table.memberId,
      memberTable.id,
      "restrict",
    ),
  ],
);

export const heroSpotVisitTable = pgTable(
  "HeroSpotVisit",
  {
    guildId: text("guildId").notNull(),
    world: text("world").notNull(),
    heroName: text("heroName").notNull(),
    heroLvl: integer("heroLvl").notNull(),
    mapId: integer("mapId").notNull(),
    mapName: text("mapName").notNull(),
    x: integer("x").notNull(),
    y: integer("y").notNull(),
    memberId: integer("memberId").notNull(),
    visitedAt: timestampMs("visitedAt").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.guildId,
        table.world,
        table.heroName,
        table.mapId,
        table.x,
        table.y,
      ],
      name: "HeroSpotVisit_pkey",
    }),
    index("HeroSpotVisit_memberId_idx").on(table.memberId),
    namedForeignKey(
      "HeroSpotVisit_guildId_fkey",
      table.guildId,
      guildTable.id,
      "cascade",
    ),
    namedForeignKey(
      "HeroSpotVisit_memberId_fkey",
      table.memberId,
      memberTable.id,
      "cascade",
    ),
  ],
);
