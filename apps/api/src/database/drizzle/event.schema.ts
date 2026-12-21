import {
  namedForeignKey,
  timestampMs,
  createdAt,
  updatedAt,
  auditTimestamps,
} from "./table-columns.js";
import { sql } from "drizzle-orm";
import type { JsonValue } from "#src/database/json";
import {
  boolean,
  doublePrecision,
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

export const coverageGapTypeEnum = pgEnum("CoverageGapType", [
  "UNASSIGNED",
  "UNCOVERED",
]);

export const eventScoringModeEnum = pgEnum("EventScoringMode", [
  "SIMPLE",
  "ADVANCED",
]);

export const pointsEditTypeEnum = pgEnum("PointsEditType", [
  "KILL_POINT",
  "RANKING",
]);

export const eventTable = pgTable(
  "Event",
  {
    id: text("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    name: text("name").notNull(),
    world: text("world").notNull(),
    startsAt: timestampMs("startsAt"),
    endsAt: timestampMs("endsAt"),
    ...auditTimestamps(),
    status: text("status", { enum: ["DRAFT", "PUBLISHED", "ARCHIVED"] })
      .notNull()
      .default("PUBLISHED"),
    rankingPeriod: text("rankingPeriod", {
      enum: ["LIFETIME", "WEEKLY", "MONTHLY"],
    })
      .notNull()
      .default("LIFETIME"),
    signupOpensAt: timestampMs("signupOpensAt"),
    basePointsPerKill: integer("basePointsPerKill").default(1).notNull(),
    assignmentTimeoutMinutes: integer("assignmentTimeoutMinutes")
      .default(5)
      .notNull(),
    participationConfirmationMinutes: integer(
      "participationConfirmationMinutes",
    )
      .default(0)
      .notNull(),
    mapAssignmentCap: integer("mapAssignmentCap"),
    scoringMode: eventScoringModeEnum("scoringMode")
      .default("SIMPLE")
      .notNull(),
    scoringRules: jsonb("scoringRules").$type<JsonValue>(),
    rulebookMarkdown: text("rulebookMarkdown"),
  },
  (table) => [
    index("Event_guildId_startsAt_endsAt_idx").on(
      table.guildId,
      table.startsAt,
      table.endsAt,
    ),
    index("Event_world_idx").on(table.world),
    namedForeignKey(
      "Event_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
  ],
);

export const userPinnedEventTable = pgTable(
  "UserPinnedEvent",
  {
    id: serial("id").notNull().primaryKey(),
    userId: text("userId").notNull(),
    eventId: text("eventId").notNull(),
    pinnedAt: timestampMs("pinnedAt").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("UserPinnedEvent_userId_eventId_key").on(
      table.userId,
      table.eventId,
    ),
    index("UserPinnedEvent_userId_pinnedAt_idx").on(
      table.userId,
      table.pinnedAt.desc(),
    ),
    index("UserPinnedEvent_eventId_idx").on(table.eventId),
    namedForeignKey(
      "UserPinnedEvent_eventId_fkey",
      table.eventId,
      eventTable.id,
      "cascade",
    ),
  ],
);

export const eventMapLocationTable = pgTable(
  "EventMapLocation",
  {
    id: text("id").notNull().primaryKey(),
    heroNpcId: text("heroNpcId").notNull(),
    name: text("name").notNull(),
    order: integer("order").default(0).notNull(),
    ...auditTimestamps(),
  },
  (table) => [
    uniqueIndex("EventMapLocation_heroNpcId_name_key").on(
      table.heroNpcId,
      table.name,
    ),
    index("EventMapLocation_heroNpcId_order_idx").on(
      table.heroNpcId,
      table.order,
    ),
    namedForeignKey(
      "EventMapLocation_heroNpcId_fkey",
      table.heroNpcId,
      eventHeroNpcTable.id,
      "cascade",
    ),
  ],
);

export const eventMapTable = pgTable(
  "EventMap",
  {
    retiredAt: timestampMs("retiredAt"),
    id: text("id").notNull().primaryKey(),
    heroNpcId: text("heroNpcId").notNull(),
    locationId: text("locationId"),
    mapId: integer("mapId").notNull(),
    mapName: text("mapName").notNull(),
    spotOverrides: jsonb("spotOverrides").$type<number[][]>(),
    ...auditTimestamps(),
  },
  (table) => [
    uniqueIndex("EventMap_heroNpcId_mapId_key").on(
      table.heroNpcId,
      table.mapId,
    ),
    index("EventMap_locationId_idx").on(table.locationId),
    namedForeignKey(
      "EventMap_heroNpcId_fkey",
      table.heroNpcId,
      eventHeroNpcTable.id,
      "cascade",
    ),
    namedForeignKey(
      "EventMap_locationId_fkey",
      table.locationId,
      eventMapLocationTable.id,
      "set null",
    ),
  ],
);

export const eventMapCoverageGapTable = pgTable(
  "EventMapCoverageGap",
  {
    id: text("id").notNull().primaryKey(),
    mapId: text("mapId").notNull(),
    heroNpcId: text("heroNpcId").notNull(),
    gapType: coverageGapTypeEnum("gapType").notNull(),
    startedAt: timestampMs("startedAt").notNull(),
    endedAt: timestampMs("endedAt"),
    durationSeconds: integer("durationSeconds"),
    hadAssignedMembers: boolean("hadAssignedMembers"),
  },
  (table) => [
    index("EventMapCoverageGap_mapId_gapType_endedAt_idx").on(
      table.mapId,
      table.gapType,
      table.endedAt,
    ),
    index("EventMapCoverageGap_heroNpcId_endedAt_idx").on(
      table.heroNpcId,
      table.endedAt,
    ),
    index("EventMapCoverageGap_heroNpcId_startedAt_idx").on(
      table.heroNpcId,
      table.startedAt,
    ),
    index("EventMapCoverageGap_mapId_startedAt_idx").on(
      table.mapId,
      table.startedAt,
    ),
    namedForeignKey(
      "EventMapCoverageGap_mapId_fkey",
      table.mapId,
      eventMapTable.id,
      "cascade",
    ),
    namedForeignKey(
      "EventMapCoverageGap_heroNpcId_fkey",
      table.heroNpcId,
      eventHeroNpcTable.id,
      "cascade",
    ),
  ],
);

export const eventMapAssignmentHistoryTable = pgTable(
  "EventMapAssignmentHistory",
  {
    acceptedRelief: boolean("acceptedRelief").default(false),
    id: text("id").notNull().primaryKey(),
    mapId: text("mapId").notNull(),
    heroNpcId: text("heroNpcId").notNull(),
    memberId: integer("memberId").notNull(),
    assignedAt: timestampMs("assignedAt").defaultNow().notNull(),
    unassignedAt: timestampMs("unassignedAt"),
  },
  (table) => [
    index("EventMapAssignmentHistory_mapId_assignedAt_idx").on(
      table.mapId,
      table.assignedAt,
    ),
    index("EventMapAssignmentHistory_heroNpcId_assignedAt_idx").on(
      table.heroNpcId,
      table.assignedAt,
    ),
    index("EventMapAssignmentHistory_memberId_idx").on(table.memberId),
    namedForeignKey(
      "EventMapAssignmentHistory_mapId_fkey",
      table.mapId,
      eventMapTable.id,
      "cascade",
    ),
    namedForeignKey(
      "EventMapAssignmentHistory_heroNpcId_fkey",
      table.heroNpcId,
      eventHeroNpcTable.id,
      "cascade",
    ),
    namedForeignKey(
      "EventMapAssignmentHistory_memberId_fkey",
      table.memberId,
      memberTable.id,
      "restrict",
    ),
  ],
);

export const eventHeroNpcTable = pgTable(
  "EventHeroNpc",
  {
    retiredAt: timestampMs("retiredAt"),
    id: text("id").notNull().primaryKey(),
    eventId: text("eventId").notNull(),
    npcId: integer("npcId"),
    npcName: text("npcName").notNull(),
    npcIcon: text("npcIcon"),
    npcLvl: integer("npcLvl"),
    npcType: text("npcType", {
      enum: ["EVENT_HERO", "HERO", "TITAN", "ELITE2"],
    })
      .notNull()
      .default("EVENT_HERO"),
    guardMode: text("guardMode", {
      enum: ["ASSIGNED", "ACTIVE_ASSIGNED", "AUTOMATIC"],
    })
      .notNull()
      .default("ASSIGNED"),
    pointsMultiplier: doublePrecision("pointsMultiplier").notNull().default(1),
    firstSpawnEligibility: text("firstSpawnEligibility", {
      enum: ["ASSIGNED", "ON_MAP", "ONLINE_ON_WORLD"],
    })
      .notNull()
      .default("ASSIGNED"),
    firstSpawnPoints: doublePrecision("firstSpawnPoints"),
    scoringRules: jsonb("scoringRules").$type<JsonValue>(),
    expiryPolicy: text("expiryPolicy", { enum: ["HOLD", "RESTART", "REVIEW"] })
      .notNull()
      .default("HOLD"),
    settlementPolicy: text("settlementPolicy", {
      enum: ["BOTH", "KILL", "EFFORT"],
    })
      .notNull()
      .default("BOTH"),
    rollover: text("rollover", { enum: ["CLEAR", "KEEP", "CONFIRM"] })
      .notNull()
      .default("CLEAR"),
    patrolFreshMinutes: integer("patrolFreshMinutes").notNull().default(5),
    lateToleranceMinutes: integer("lateToleranceMinutes").default(60),
    minCharacterLevel: integer("minCharacterLevel"),
    maxCharacterLevel: integer("maxCharacterLevel"),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("EventHeroNpc_eventId_npcName_key").on(
      table.eventId,
      table.npcName,
    ),
    namedForeignKey(
      "EventHeroNpc_eventId_fkey",
      table.eventId,
      eventTable.id,
      "cascade",
    ),
  ],
);

export const eventPresenceLogTable = pgTable(
  "EventPresenceLog",
  {
    id: text("id").notNull().primaryKey(),
    mapId: text("mapId").notNull(),
    memberId: integer("memberId").notNull(),
    sessionId: text("sessionId"),
    characterId: integer("characterId"),
    characterLevel: integer("characterLevel"),
    disconnected: boolean("disconnected").notNull().default(false),
    eligible: boolean("eligible").notNull().default(false),
    isAfk: boolean("isAfk").notNull(),
    startedAt: timestampMs("startedAt").defaultNow().notNull(),
    endedAt: timestampMs("endedAt"),
  },
  (table) => [
    uniqueIndex("EventPresenceLog_session_start")
      .on(table.mapId, table.memberId, table.sessionId, table.startedAt)
      .where(sql`${table.sessionId} IS NOT NULL`),
    index("EventPresenceLog_mapId_memberId_idx").on(
      table.mapId,
      table.memberId,
    ),
    index("EventPresenceLog_mapId_endedAt_isAfk_memberId_idx").on(
      table.mapId,
      table.endedAt,
      table.isAfk,
      table.memberId,
    ),
    index("EventPresenceLog_startedAt_endedAt_idx").on(
      table.startedAt,
      table.endedAt,
    ),
    namedForeignKey(
      "EventPresenceLog_mapId_fkey",
      table.mapId,
      eventMapTable.id,
      "cascade",
    ),
    namedForeignKey(
      "EventPresenceLog_memberId_fkey",
      table.memberId,
      memberTable.id,
      "restrict",
    ),
  ],
);

export const eventScoringRevisionTable = pgTable(
  "EventScoringRevision",
  {
    id: text("id").primaryKey(),
    eventId: text("eventId")
      .notNull()
      .references(() => eventTable.id, { onDelete: "cascade" }),
    config: jsonb("config").$type<JsonValue>().notNull(),
    createdAt: timestampMs("createdAt").notNull().defaultNow(),
  },
  (table) => [index("EventScoringRevision_eventId").on(table.eventId)],
);

export const eventHeroKillTable = pgTable(
  "EventHeroKill",
  {
    scoringRevisionId: text("scoringRevisionId").references(
      () => eventScoringRevisionTable.id,
    ),
    id: text("id").notNull().primaryKey(),
    heroNpcId: text("heroNpcId").notNull(),
    verificationDueAt: timestampMs("verificationDueAt"),
    scoringEvidence: jsonb("scoringEvidence").$type<JsonValue>(),
    outcome: text("outcome", { enum: ["KILL", "EFFORT"] })
      .notNull()
      .default("KILL"),
    killedAt: timestampMs("killedAt").defaultNow().notNull(),
    minSpawnTimeAtKill: timestampMs("minSpawnTimeAtKill").notNull(),
    maxSpawnTimeAtKill: timestampMs("maxSpawnTimeAtKill").notNull(),
    timerCreatedById: integer("timerCreatedById"),
    isManualClose: boolean("isManualClose").default(false).notNull(),
    windowKey: text("windowKey"),
  },
  (table) => [
    index("EventHeroKill_verificationDueAt_idx")
      .on(table.verificationDueAt)
      .where(sql`${table.verificationDueAt} is not null`),
    uniqueIndex("EventHeroKill_heroNpcId_windowKey_isManualClose_key").on(
      table.heroNpcId,
      table.windowKey,
      table.isManualClose,
    ),
    index("EventHeroKill_heroNpcId_killedAt_id_idx").on(
      table.heroNpcId,
      table.killedAt.desc().nullsFirst(),
      table.id.desc().nullsFirst(),
    ),
    index("EventHeroKill_killedAt_id_idx").on(
      table.killedAt.desc().nullsFirst(),
      table.id.desc().nullsFirst(),
    ),
    namedForeignKey(
      "EventHeroKill_heroNpcId_fkey",
      table.heroNpcId,
      eventHeroNpcTable.id,
      "cascade",
    ),
    namedForeignKey(
      "EventHeroKill_timerCreatedById_fkey",
      table.timerCreatedById,
      memberTable.id,
      "set null",
    ),
  ],
);

export const eventKillPointTable = pgTable(
  "EventKillPoint",
  {
    id: text("id").notNull().primaryKey(),
    killId: text("killId").notNull(),
    memberId: integer("memberId").notNull(),
    basePoints: doublePrecision("basePoints").notNull(),
    points: doublePrecision("points").notNull(),
    manualAdjustmentPoints: doublePrecision("manualAdjustmentPoints")
      .default(0)
      .notNull(),
    trackingDurationSeconds: integer("trackingDurationSeconds"),
    trackingDurationPercentage: doublePrecision("trackingDurationPercentage"),
    confirmationDeadlineAt: timestampMs("confirmationDeadlineAt"),
    confirmedAt: timestampMs("confirmedAt"),
    confirmationExpiredAcknowledgedAt: timestampMs(
      "confirmationExpiredAcknowledgedAt",
    ),
    timeOnMapSeconds: integer("timeOnMapSeconds").notNull(),
    afkPercentage: doublePrecision("afkPercentage").notNull(),
    wasPresent: boolean("wasPresent").notNull(),
    bonusBreakdown: jsonb("bonusBreakdown").$type<JsonValue>(),
    mapPresenceData: jsonb("mapPresenceData"),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("EventKillPoint_killId_memberId_key").on(
      table.killId,
      table.memberId,
    ),
    index("EventKillPoint_memberId_killId_idx").on(
      table.memberId,
      table.killId,
    ),
    index("EventKillPoint_memberId_confirmationDeadlineAt_confirmedAt_idx").on(
      table.memberId,
      table.confirmationDeadlineAt,
      table.confirmedAt,
    ),
    namedForeignKey(
      "EventKillPoint_killId_fkey",
      table.killId,
      eventHeroKillTable.id,
      "cascade",
    ),
    namedForeignKey(
      "EventKillPoint_memberId_fkey",
      table.memberId,
      memberTable.id,
      "restrict",
    ),
  ],
);

export const eventRankingTable = pgTable(
  "EventRanking",
  {
    id: text("id").notNull().primaryKey(),
    eventId: text("eventId").notNull(),
    memberId: integer("memberId").notNull(),
    heroNpcName: text("heroNpcName").notNull(),
    totalPoints: doublePrecision("totalPoints").default(0).notNull(),
    manualAdjustmentPoints: doublePrecision("manualAdjustmentPoints")
      .default(0)
      .notNull(),
    totalKills: integer("totalKills").default(0).notNull(),
    totalTimeSeconds: integer("totalTimeSeconds").default(0).notNull(),
    avgAfkPercentage: doublePrecision("avgAfkPercentage").default(0).notNull(),
    pointsModified: boolean("pointsModified").default(false).notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("EventRanking_eventId_memberId_heroNpcName_key").on(
      table.eventId,
      table.memberId,
      table.heroNpcName,
    ),
    index("EventRanking_eventId_totalPoints_idx").on(
      table.eventId,
      table.totalPoints.desc(),
    ),
    namedForeignKey(
      "EventRanking_eventId_fkey",
      table.eventId,
      eventTable.id,
      "cascade",
    ),
    namedForeignKey(
      "EventRanking_memberId_fkey",
      table.memberId,
      memberTable.id,
      "restrict",
    ),
  ],
);

export const eventPointsEditHistoryTable = pgTable(
  "EventPointsEditHistory",
  {
    id: text("id").notNull().primaryKey(),
    rankingId: text("rankingId").notNull(),
    previousPoints: doublePrecision("previousPoints").notNull(),
    newPoints: doublePrecision("newPoints").notNull(),
    editType: pointsEditTypeEnum("editType").notNull(),
    editedByUserId: text("editedByUserId").notNull(),
    comment: text("comment"),
    editedAt: timestampMs("editedAt").defaultNow().notNull(),
  },
  (table) => [
    index("EventPointsEditHistory_rankingId_editedAt_idx").on(
      table.rankingId,
      table.editedAt.desc(),
    ),
    namedForeignKey(
      "EventPointsEditHistory_rankingId_fkey",
      table.rankingId,
      eventRankingTable.id,
      "cascade",
    ),
  ],
);

export const eventRespawnWindowSummaryTable = pgTable(
  "EventRespawnWindowSummary",
  {
    id: text("id").notNull().primaryKey(),
    heroNpcId: text("heroNpcId").notNull(),
    killId: text("killId"),
    windowOpenedAt: timestampMs("windowOpenedAt").notNull(),
    windowClosedAt: timestampMs("windowClosedAt").notNull(),
    minSpawnTime: timestampMs("minSpawnTime").notNull(),
    maxSpawnTime: timestampMs("maxSpawnTime").notNull(),
    wasManualClose: boolean("wasManualClose").default(false).notNull(),
    totalWindowSeconds: integer("totalWindowSeconds").notNull(),
    totalCoverageSeconds: integer("totalCoverageSeconds").notNull(),
    totalUncoveredSeconds: integer("totalUncoveredSeconds").notNull(),
    totalUnassignedSeconds: integer("totalUnassignedSeconds").notNull(),
    coveragePercentage: doublePrecision("coveragePercentage").notNull(),
    memberStats: jsonb("memberStats").notNull(),
    mapStats: jsonb("mapStats").notNull(),
    gapsTimeline: jsonb("gapsTimeline").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("EventRespawnWindowSummary_killId_key").on(table.killId),
    index("EventRespawnWindowSummary_heroNpcId_idx").on(table.heroNpcId),
    namedForeignKey(
      "EventRespawnWindowSummary_heroNpcId_fkey",
      table.heroNpcId,
      eventHeroNpcTable.id,
      "cascade",
    ),
    namedForeignKey(
      "EventRespawnWindowSummary_killId_fkey",
      table.killId,
      eventHeroKillTable.id,
      "set null",
    ),
  ],
);

export const eventMapToMemberTable = pgTable(
  "_EventMapToMember",
  {
    A: text("A").notNull(),
    B: integer("B").notNull(),
    reconfirmBy: timestampMs("reconfirmBy"),
    reliefId: text("reliefId"),
    reliefTo: integer("reliefTo"),
    reliefExpiresAt: timestampMs("reliefExpiresAt"),
  },
  (table) => [
    primaryKey({
      columns: [table.A, table.B],
      name: "_EventMapToMember_AB_pkey",
    }),
    index("_EventMapToMember_B_index").on(table.B),
    namedForeignKey(
      "_EventMapToMember_A_fkey",
      table.A,
      eventMapTable.id,
      "cascade",
    ),
    namedForeignKey(
      "_EventMapToMember_B_fkey",
      table.B,
      memberTable.id,
      "cascade",
    ),
  ],
);

export const eventWindowTable = pgTable(
  "EventWindow",
  {
    scoringRevisionId: text("scoringRevisionId").references(
      () => eventScoringRevisionTable.id,
    ),
    id: text("id").primaryKey(),
    heroNpcId: text("heroNpcId")
      .notNull()
      .references(() => eventHeroNpcTable.id, { onDelete: "cascade" }),
    openedAt: timestampMs("openedAt").notNull(),
    minSpawnTime: timestampMs("minSpawnTime").notNull(),
    maxSpawnTime: timestampMs("maxSpawnTime").notNull(),
    isFirst: boolean("isFirst").notNull().default(false),
    expiryAppliedAt: timestampMs("expiryAppliedAt"),
    closedAt: timestampMs("closedAt"),
    outcome: text("outcome", {
      enum: ["KILL", "CANCELLED", "EFFORT", "REVIEW"],
    }),
    actorMemberId: integer("actorMemberId").notNull(),
    resolvedBy: integer("resolvedBy"),
    reason: text("reason"),
  },
  (table) => [
    uniqueIndex("EventWindow_active")
      .on(table.heroNpcId)
      .where(sql`${table.closedAt} IS NULL AND ${table.outcome} IS NULL`),
    index("EventWindow_history").on(table.heroNpcId, table.openedAt),
  ],
);

export const eventActionTable = pgTable(
  "EventAction",
  {
    id: serial("id").primaryKey(),
    guildId: text("guildId")
      .notNull()
      .references(() => guildTable.id, { onDelete: "cascade" }),
    eventId: text("eventId").notNull(),
    actorId: integer("actorId").notNull(),
    action: text("action").notNull(),
    heroId: text("heroId"),
    at: timestampMs("at").defaultNow().notNull(),
  },
  (t) => [index("EventAction_eventId_id_idx").on(t.eventId, t.id)],
);
