import * as Schema from "effect/Schema";
import { isValidTimeZone } from "@lootlog/datetime";
import {
  EVENT_SCORING_ACTION_TYPES,
  EVENT_SCORING_BOOLEAN_FACTORS,
  EVENT_SCORING_MODES,
  EVENT_SCORING_NUMERIC_FACTORS,
  EVENT_SCORING_NUMERIC_OPERATORS,
} from "@lootlog/domain/scoring";
import {
  GROUP_COUNTINGS,
  GROUP_SIZE_COMPARISONS,
} from "@lootlog/domain/scoring-presence";
import {
  SafeInteger,
  JsonValue,
  NonNegativeSafeInteger,
  NonEmptyString,
  DateTimeString,
  FiniteNumber,
  BooleanQuery,
  WorldParam,
} from "@lootlog/schema/http-scalars";
import { MemberIdParam, MemberSummary } from "#src/contracts/shared";

const SpawnWindowTimestamp = DateTimeString.check(Schema.isMinLength(1));

const ScoringClockTime = Schema.String.check(
  Schema.isPattern(new RegExp("^([01]\\d|2[0-3]):([0-5]\\d)$", "u")),
);

export const eventTargetFields = {
  patrolFreshMinutes: Schema.optionalKey(
    Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 60 })),
  ),
  firstSpawnEligibility: Schema.optionalKey(
    Schema.Literals(["ASSIGNED", "ON_MAP", "ONLINE_ON_WORLD"]),
  ),
  guardMode: Schema.optionalKey(
    Schema.Literals(["ASSIGNED", "ACTIVE_ASSIGNED", "AUTOMATIC"]),
  ),
  npcType: Schema.optionalKey(
    Schema.Literals(["HERO", "EVENT_HERO", "TITAN", "ELITE2"]),
  ),
  pointsMultiplier: Schema.optionalKey(
    FiniteNumber.check(Schema.isBetween({ minimum: 0, maximum: 1000 })),
  ),
  firstSpawnPoints: Schema.optionalKey(
    Schema.NullOr(FiniteNumber.check(Schema.isGreaterThanOrEqualTo(0))),
  ),
  expiryPolicy: Schema.optionalKey(
    Schema.Literals(["HOLD", "RESTART", "REVIEW"]),
  ),
  settlementPolicy: Schema.optionalKey(
    Schema.Literals(["BOTH", "KILL", "EFFORT"]),
  ),
  rollover: Schema.optionalKey(Schema.Literals(["CLEAR", "KEEP", "CONFIRM"])),
  minCharacterLevel: Schema.optionalKey(Schema.NullOr(NonNegativeSafeInteger)),
  maxCharacterLevel: Schema.optionalKey(Schema.NullOr(NonNegativeSafeInteger)),
  lateToleranceMinutes: Schema.optionalKey(
    Schema.NullOr(NonNegativeSafeInteger),
  ),
};

export const eventStateFields = {
  status: Schema.optionalKey(
    Schema.Literals(["PUBLISHED", "DRAFT", "ARCHIVED"]),
  ),
  rankingPeriod: Schema.optionalKey(
    Schema.Literals(["LIFETIME", "WEEKLY", "MONTHLY"]),
  ),
};

const EventRelief = Schema.Struct({
  id: Schema.String,
  memberId: SafeInteger,
  toMemberId: Schema.NullOr(SafeInteger),
  expiresAt: DateTimeString,
});

export const RankingPeriodQuery = Schema.Struct({
  from: Schema.optionalKey(DateTimeString),
  to: Schema.optionalKey(DateTimeString),
});

export const activeTargetPolicyFields = {
  activeGuardMode: eventTargetFields.guardMode,
  activeRollover: eventTargetFields.rollover,
  activeMinCharacterLevel: eventTargetFields.minCharacterLevel,
  activeMaxCharacterLevel: eventTargetFields.maxCharacterLevel,
  activeFirstSpawnEligibility: eventTargetFields.firstSpawnEligibility,
  activeFirstSpawnPoints: eventTargetFields.firstSpawnPoints,
  activePointsMultiplier: eventTargetFields.pointsMultiplier,
};

const EventHeroSummary = Schema.Struct({
  ...activeTargetPolicyFields,
  ...eventTargetFields,
  scoringRules: Schema.optionalKey(JsonValue),
  id: Schema.String,
  npcId: Schema.NullOr(FiniteNumber),
  npcName: Schema.String,
  npcIcon: Schema.NullOr(Schema.String),
  npcLvl: Schema.NullOr(FiniteNumber),
});

const NumericScoringCondition = Schema.Struct({
  type: Schema.Literal("NUMERIC"),
  factor: Schema.Literals(EVENT_SCORING_NUMERIC_FACTORS),
  operator: Schema.Literals(EVENT_SCORING_NUMERIC_OPERATORS),
  value: FiniteNumber,
});

const BooleanScoringCondition = Schema.Struct({
  type: Schema.Literal("BOOLEAN"),
  factor: Schema.Literals(EVENT_SCORING_BOOLEAN_FACTORS),
  value: Schema.Boolean,
});

const KillTimeWindowCondition = Schema.Struct({
  type: Schema.Literal("KILL_TIME_IN_WINDOW"),
  from: ScoringClockTime,
  to: ScoringClockTime,
});

const RespawnWindowCoverageCondition = Schema.Struct({
  type: Schema.Literal("RESPAWN_WINDOW_COVERAGE"),
  from: ScoringClockTime,
  to: ScoringClockTime,
  operator: Schema.Literals(EVENT_SCORING_NUMERIC_OPERATORS),
  value: FiniteNumber,
});

const ScoringPercentage = FiniteNumber.check(
  Schema.isGreaterThanOrEqualTo(0),
).check(Schema.isLessThanOrEqualTo(100));

const GroupSize = SafeInteger.check(Schema.isGreaterThanOrEqualTo(1));

const RespawnJoinCondition = Schema.Struct({
  type: Schema.Literal("RESPAWN_JOIN"),
  toleranceSeconds: NonNegativeSafeInteger,
});

const GroupSizeCondition = Schema.Struct({
  type: Schema.Literal("GROUP_SIZE"),
  counting: Schema.Literals(GROUP_COUNTINGS),
  size: Schema.Struct({
    comparison: Schema.Literals(GROUP_SIZE_COMPARISONS),
    value: GroupSize,
    to: GroupSize,
  }),
  minSharePercentage: ScoringPercentage,
  minTimePercentage: ScoringPercentage,
});

const ScoringAction = Schema.Struct({
  type: Schema.Literals(EVENT_SCORING_ACTION_TYPES),
  points: Schema.optionalKey(
    FiniteNumber.check(Schema.isGreaterThanOrEqualTo(0)),
  ),
});

const ScoringRule = Schema.Struct({
  id: Schema.String,
  name: Schema.optionalKey(Schema.String),
  enabled: Schema.optionalKey(Schema.Boolean),
  conditions: Schema.Array(
    Schema.Union(
      [
        NumericScoringCondition,
        BooleanScoringCondition,
        KillTimeWindowCondition,
        RespawnWindowCoverageCondition,
        RespawnJoinCondition,
        GroupSizeCondition,
      ],
      { mode: "oneOf" },
    ),
  ),
  action: ScoringAction,
});

const EventScoringRules = Schema.Struct({
  version: FiniteNumber.check(Schema.isGreaterThanOrEqualTo(1)).check(
    Schema.isLessThanOrEqualTo(1),
  ),
  timezone: Schema.String.check(
    Schema.makeFilter((value) =>
      !value.trim() || isValidTimeZone(value.trim())
        ? undefined
        : "timezone must be a supported IANA time zone",
    ),
  ),
  hardCapPoints: FiniteNumber.check(Schema.isGreaterThanOrEqualTo(0)),
  minTrackingPercentForBonuses: Schema.optionalKey(
    FiniteNumber.check(Schema.isGreaterThanOrEqualTo(0)).check(
      Schema.isLessThanOrEqualTo(100),
    ),
  ),
  rules: Schema.Array(ScoringRule),
}).check(
  Schema.makeFilter((scoring) =>
    scoring.rules.every((rule) =>
      rule.conditions.every(
        (condition) =>
          condition.type !== "GROUP_SIZE" ||
          condition.size.comparison !== "BETWEEN" ||
          condition.size.to >= condition.size.value,
      ),
    )
      ? undefined
      : { path: ["rules"], issue: "group size ranges must not be inverted" },
  ),
);

const spotCoordinate = Schema.Int.check(
  Schema.isBetween({ minimum: 0, maximum: 1023 }),
);

const SpotOverrides = Schema.NullOr(
  Schema.Array(
    Schema.Array(spotCoordinate).check(
      Schema.isMinLength(2),
      Schema.isMaxLength(2),
    ),
  ).check(Schema.isMaxLength(64)),
);

const mapFields = { mapId: SafeInteger, mapName: Schema.String };

const EventMapDefinition = Schema.Struct({
  locationName: Schema.optionalKey(Schema.NonEmptyString),
  spotOverrides: Schema.optionalKey(SpotOverrides),
  ...mapFields,
});

const EventHeroDefinition = Schema.Struct({
  locations: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        name: Schema.NonEmptyString.check(Schema.isMaxLength(160)),
        order: Schema.Int.check(
          Schema.isBetween({ minimum: 0, maximum: 2147483647 }),
        ),
      }),
    ),
  ),
  ...eventTargetFields,
  npcLvl: Schema.optionalKey(Schema.NullOr(NonNegativeSafeInteger)),
  scoringRules: Schema.optionalKey(Schema.NullOr(EventScoringRules)),
  npcId: Schema.optionalKey(SafeInteger),
  npcName: Schema.String,
  maps: Schema.Array(EventMapDefinition),
});

const EventRoleAppearance = Schema.Struct({
  position: FiniteNumber,
  color: Schema.NullOr(FiniteNumber),
});

const EventAssignedMember = Schema.Struct({
  ...MemberSummary.fields,
  reconfirmBy: Schema.optionalKey(Schema.NullOr(Schema.String)),
  roles: Schema.Array(EventRoleAppearance),
});

export const UpdateEventSpotsRequest = Schema.Struct({
  spotOverrides: SpotOverrides,
  expectedSpotOverrides: SpotOverrides,
}).annotate({ identifier: "UpdateEventSpotsRequest" });

export type UpdateEventSpotsRequest = typeof UpdateEventSpotsRequest.Type;

const EventMapAssignment = Schema.Struct({
  spotOverrides: Schema.optionalKey(SpotOverrides),
  reliefRequests: Schema.optionalKey(Schema.Array(EventRelief)),
  id: Schema.String,
  mapId: FiniteNumber,
  mapName: Schema.String,
  locationId: Schema.NullOr(Schema.String),
  assignedMembers: Schema.Array(EventAssignedMember),
});

const EventRarityTotals = Schema.Struct({
  unique: FiniteNumber,
  heroic: FiniteNumber,
  legendary: FiniteNumber,
});

const EventLeaderboard = Schema.Struct({
  winner: Schema.NullOr(
    Schema.Struct({
      member: MemberSummary,
      primaryValue: FiniteNumber,
      secondaryValue: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
    }),
  ),
  candidateCount: FiniteNumber,
  tiedWinnerCount: FiniteNumber,
});

const EventHeroCoverage = Schema.Struct({
  heroNpcId: Schema.String,
  npcName: Schema.String,
  npcIcon: Schema.NullOr(Schema.String),
  mapCount: FiniteNumber,
  totalKills: FiniteNumber,
  coveragePercentage: FiniteNumber,
});

const ParticipationConfirmation = Schema.Struct({
  killId: Schema.String,
  killedAt: DateTimeString,
  confirmationDeadlineAt: DateTimeString,
  heroNpc: EventHeroSummary,
});

const PointAdjustment = Schema.Struct({
  pointsDelta: FiniteNumber,
  comment: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(500))),
});

const EventCoverageGap = Schema.Struct({
  id: Schema.String,
  mapId: Schema.String,
  heroNpcId: Schema.String,
  gapType: Schema.Literals(["UNASSIGNED", "UNCOVERED"]),
  startedAt: DateTimeString,
  endedAt: Schema.NullOr(DateTimeString),
  durationSeconds: Schema.NullOr(FiniteNumber),
});

const EventSummary = Schema.Struct({
  ...eventStateFields,
  signupOpensAt: Schema.optionalKey(Schema.NullOr(DateTimeString)),
  assignmentTimeoutMinutes: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
  mapAssignmentCap: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
  id: Schema.String,
  guildId: Schema.String,
  name: Schema.String,
  world: Schema.String,
  active: Schema.Boolean,
  startsAt: Schema.NullOr(DateTimeString),
  endsAt: Schema.NullOr(DateTimeString),
  createdAt: DateTimeString,
  updatedAt: DateTimeString,
  heroNpcs: Schema.Array(EventHeroSummary),
});

type EventListItemResponse = typeof EventListItemResponse.Type;

export const eventCardFields = {
  activeWindows: Schema.optionalKey(Schema.Int),
  gapCount: Schema.optionalKey(Schema.Int),
  memberCount: Schema.optionalKey(Schema.Int),
  myPlace: Schema.optionalKey(Schema.NullOr(Schema.Int)),
};

const EventListItemResponse = Schema.Struct({
  ...EventSummary.fields,
  ...eventCardFields,
}).annotate({
  identifier: "EventListItemResponseDto",
});

const eventConfigurationInputFields = {
  ...eventStateFields,
  signupOpensAt: Schema.optionalKey(Schema.NullOr(DateTimeString)),
  basePointsPerKill: Schema.optionalKey(NonNegativeSafeInteger),
  assignmentTimeoutMinutes: Schema.optionalKey(NonNegativeSafeInteger),
  participationConfirmationMinutes: Schema.optionalKey(NonNegativeSafeInteger),
  mapAssignmentCap: Schema.optionalKey(NonNegativeSafeInteger),
  rulebookMarkdown: Schema.optionalKey(
    Schema.String.check(Schema.isMaxLength(10000)),
  ),
  scoringRules: Schema.optionalKey(EventScoringRules),
  scoringMode: Schema.optionalKey(Schema.Literals(EVENT_SCORING_MODES)),
};

export type CreateEventRequest = typeof CreateEventRequest.Type;

export const CreateEventRequest = Schema.Struct({
  name: Schema.String,
  world: WorldParam,
  startsAt: Schema.optionalKey(DateTimeString),
  endsAt: Schema.optionalKey(DateTimeString),
  ...eventConfigurationInputFields,
  heroNpcs: Schema.optionalKey(Schema.Array(EventHeroDefinition)),
})
  .check(
    Schema.makeFilter((data) =>
      data.startsAt === undefined ||
      data.endsAt === undefined ||
      Date.parse(data.endsAt) >= Date.parse(data.startsAt)
        ? undefined
        : { path: ["endsAt"], issue: "endsAt must not be before startsAt" },
    ),
  )
  .annotate({ identifier: "CreateEventDto" });

const eventResponseFields = {
  ...eventStateFields,
  signupOpensAt: Schema.optionalKey(Schema.NullOr(DateTimeString)),
  id: Schema.String,
  guildId: Schema.String,
  name: Schema.String,
  world: Schema.String,
  active: Schema.Boolean,
  startsAt: Schema.NullOr(DateTimeString),
  endsAt: Schema.NullOr(DateTimeString),
  createdAt: DateTimeString,
  updatedAt: DateTimeString,
  basePointsPerKill: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
  assignmentTimeoutMinutes: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
  participationConfirmationMinutes: Schema.optionalKey(
    Schema.NullOr(FiniteNumber),
  ),
  mapAssignmentCap: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
  rulebookMarkdown: Schema.optionalKey(Schema.NullOr(Schema.String)),
  scoringMode: Schema.Literals(EVENT_SCORING_MODES),
};

export type EventMutationResponse = typeof EventMutationResponse.Type;

export const EventMutationResponse = Schema.Struct({
  ...eventResponseFields,
  scoringRules: JsonValue,
  heroNpcs: Schema.Array(
    Schema.Struct({
      ...EventHeroSummary.fields,
      maps: Schema.Array(EventMapAssignment),
    }),
  ),
}).annotate({ identifier: "EventMutationResponseDto" });

export type EventOverviewResponse = typeof EventOverviewResponse.Type;

export const EventOverviewResponse = Schema.Struct({
  ...eventResponseFields,
  scoringRules: JsonValue,
  heroNpcs: Schema.Array(EventHeroSummary),
}).annotate({ identifier: "EventOverviewResponseDto" });

export type UpdateEventRequest = typeof UpdateEventRequest.Type;

export const UpdateEventRequest = Schema.Struct({
  applyScoringToWindowIds: Schema.optionalKey(Schema.Array(NonEmptyString)),
  expectedUpdatedAt: Schema.optionalKey(DateTimeString),
  name: Schema.optionalKey(Schema.String),
  startsAt: Schema.optionalKey(DateTimeString),
  endsAt: Schema.optionalKey(Schema.NullOr(DateTimeString)),
  heroNpcs: Schema.optionalKey(Schema.Array(EventHeroDefinition)),
  ...eventConfigurationInputFields,
}).annotate({ identifier: "UpdateEventDto" });

export type EventAnalyticsResponse = typeof EventAnalyticsResponse.Type;

export const EventAnalyticsResponse = Schema.Struct({
  generatedAt: DateTimeString,
  event: Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    world: Schema.String,
    startsAt: Schema.NullOr(DateTimeString),
    endsAt: Schema.NullOr(DateTimeString),
    heroCount: FiniteNumber,
    mapCount: FiniteNumber,
    spawnCount: FiniteNumber,
  }),
  overview: Schema.Struct({
    totalKills: FiniteNumber,
    participantCount: FiniteNumber,
    totalPoints: FiniteNumber,
    totalTrackedSeconds: FiniteNumber,
    totalAfkSeconds: FiniteNumber,
    coveragePercentage: FiniteNumber,
    avgMapsPerSpawnWindow: FiniteNumber,
    busiestHour: Schema.NullOr(FiniteNumber),
    busiestHourKills: FiniteNumber,
    totalLoots: FiniteNumber,
    rarityTotals: EventRarityTotals,
  }),
  leaders: Schema.Struct({
    topHunter: EventLeaderboard,
    topScorer: EventLeaderboard,
    longestDuty: EventLeaderboard,
    topAfk: EventLeaderboard,
    mostFlexible: EventLeaderboard,
    topEfficiency: EventLeaderboard,
  }),
  coverage: Schema.Struct({
    totalWindowCount: FiniteNumber,
    totalWindowSeconds: FiniteNumber,
    totalCoverageSeconds: FiniteNumber,
    totalUncoveredSeconds: FiniteNumber,
    totalUnassignedSeconds: FiniteNumber,
    coveragePercentage: FiniteNumber,
    avgMapsPerSpawnWindow: FiniteNumber,
    bestHeroCoverage: Schema.NullOr(EventHeroCoverage),
    roughestHeroCoverage: Schema.NullOr(EventHeroCoverage),
  }),
  heroes: Schema.Array(
    Schema.Struct({
      heroNpcId: Schema.String,
      npcId: Schema.NullOr(FiniteNumber),
      npcName: Schema.String,
      npcIcon: Schema.NullOr(Schema.String),
      mapCount: FiniteNumber,
      totalKills: FiniteNumber,
      totalPoints: FiniteNumber,
      coveragePercentage: FiniteNumber,
      rarityTotals: EventRarityTotals,
      topHunter: EventLeaderboard,
    }),
  ),
  loot: Schema.Struct({
    totalLoots: FiniteNumber,
    rarityTotals: EventRarityTotals,
    heroBreakdown: Schema.Array(
      Schema.Struct({
        heroNpcId: Schema.String,
        npcName: Schema.String,
        npcIcon: Schema.NullOr(Schema.String),
        totalLoots: FiniteNumber,
        rarityTotals: EventRarityTotals,
      }),
    ),
  }),
}).annotate({ identifier: "EventAnalyticsApiResponseDto" });

export type EventMapsResponse = typeof EventMapsResponse.Type;

export const EventLocationsResponse = Schema.Array(
  Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    order: FiniteNumber,
    maps: Schema.Array(EventMapAssignment),
  }),
);

export const EventMapsResponse = Schema.Struct({
  id: Schema.String,
  heroNpcs: Schema.Array(
    Schema.Struct({
      ...EventHeroSummary.fields,
      locations: EventLocationsResponse,
      maps: Schema.Array(EventMapAssignment),
    }),
  ),
}).annotate({ identifier: "EventMapsResponseDto" });

export type AssignEventMemberRequest = typeof AssignEventMemberRequest.Type;

export const AssignEventMemberRequest = Schema.Struct({
  memberId: SafeInteger,
}).annotate({ identifier: "AssignMemberDto" });

export type CreateEventHeroRequest = typeof CreateEventHeroRequest.Type;

export const CreateEventHeroRequest = Schema.Struct({
  ...eventTargetFields,
  npcLvl: Schema.optionalKey(Schema.NullOr(NonNegativeSafeInteger)),
  scoringRules: Schema.optionalKey(Schema.NullOr(EventScoringRules)),
  npcId: Schema.optionalKey(SafeInteger),
  npcName: Schema.String,
  maps: Schema.optionalKey(Schema.Array(Schema.Struct(mapFields))),
}).annotate({ identifier: "CreateHeroDto" });

export type UpdateEventHeroRequest = typeof UpdateEventHeroRequest.Type;

export const UpdateEventHeroRequest = Schema.Struct({
  applyScoringToWindowId: Schema.optionalKey(NonEmptyString),
  ...eventTargetFields,
  npcLvl: Schema.optionalKey(Schema.NullOr(NonNegativeSafeInteger)),
  scoringRules: Schema.optionalKey(Schema.NullOr(EventScoringRules)),
  npcName: Schema.String,
  npcId: Schema.optionalKey(FiniteNumber),
}).annotate({ identifier: "UpdateHeroDto" });

export type CreateEventMapRequest = typeof CreateEventMapRequest.Type;

export const CreateEventMapRequest = Schema.Struct(mapFields).annotate({
  identifier: "CreateMapDto",
});

export type EventMapResponse = typeof EventMapResponse.Type;

export const EventMapResponse = EventMapAssignment.annotate({
  identifier: "EventMapResponseDto",
});

export type CreateEventLocationRequest = typeof CreateEventLocationRequest.Type;

export const CreateEventLocationRequest = Schema.Struct({
  name: NonEmptyString.check(Schema.isMaxLength(50)),
}).annotate({ identifier: "CreateLocationDto" });

export type UpdateEventLocationRequest = typeof UpdateEventLocationRequest.Type;

export const UpdateEventLocationRequest = Schema.Struct({
  name: Schema.optionalKey(NonEmptyString.check(Schema.isMaxLength(50))),
}).annotate({ identifier: "UpdateLocationDto" });

export type ReorderEventLocationsRequest =
  typeof ReorderEventLocationsRequest.Type;

export const ReorderEventLocationsRequest = Schema.Struct({
  locationIds: Schema.Array(Schema.String),
}).annotate({ identifier: "ReorderLocationsDto" });

export type AssignEventMapLocationRequest =
  typeof AssignEventMapLocationRequest.Type;

export const AssignEventMapLocationRequest = Schema.Struct({
  locationId: Schema.optionalKey(Schema.NullOr(Schema.String)),
}).annotate({ identifier: "AssignMapLocationDto" });

export type PendingParticipationConfirmationsResponse =
  typeof PendingParticipationConfirmationsResponse.Type;

export const PendingParticipationConfirmationsResponse = Schema.Struct({
  items: Schema.Array(ParticipationConfirmation),
  expiredItems: Schema.Array(ParticipationConfirmation),
}).annotate({ identifier: "PendingParticipationConfirmationsResponseDto" });

export type AcknowledgeExpiredParticipationConfirmationsRequest =
  typeof AcknowledgeExpiredParticipationConfirmationsRequest.Type;

export const AcknowledgeExpiredParticipationConfirmationsRequest =
  Schema.Struct({
    killIds: Schema.Array(Schema.String).check(Schema.isMinLength(1)),
  }).annotate({
    identifier: "AcknowledgeExpiredParticipationConfirmationsDto",
  });

export type AcknowledgeExpiredParticipationConfirmationsResponse =
  typeof AcknowledgeExpiredParticipationConfirmationsResponse.Type;

export const AcknowledgeExpiredParticipationConfirmationsResponse =
  Schema.Struct({
    acknowledgedCount: NonNegativeSafeInteger,
  }).annotate({
    identifier: "AcknowledgeExpiredParticipationConfirmationsResponseDto",
  });

export type ConfirmParticipationForKillResponse =
  typeof ConfirmParticipationForKillResponse.Type;

export const ConfirmParticipationForKillResponse = Schema.Struct({
  success: Schema.Boolean,
  confirmedNow: Schema.Boolean,
}).annotate({ identifier: "ConfirmParticipationForKillResponseDto" });

type EventRankingEntryResponse = typeof EventRankingEntryResponse.Type;

const EventRankingEntryResponse = Schema.Struct({
  id: Schema.String,
  eventId: Schema.String,
  memberId: FiniteNumber,
  heroNpcName: Schema.String,
  totalPoints: FiniteNumber,
  totalKills: FiniteNumber,
  totalTimeSeconds: FiniteNumber,
  avgAfkPercentage: FiniteNumber,
  pointsModified: Schema.Boolean,
  updatedAt: DateTimeString,
  member: Schema.Struct({
    ...MemberSummary.fields,
    roles: Schema.Array(EventRoleAppearance),
  }),
  editHistory: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      rankingId: Schema.String,
      previousPoints: FiniteNumber,
      newPoints: FiniteNumber,
      deltaPoints: FiniteNumber,
      editType: Schema.Literals(["KILL_POINT", "RANKING"]),
      editedByUserId: Schema.String,
      editedByName: Schema.NullOr(Schema.String),
      comment: Schema.NullOr(Schema.String),
      editedAt: DateTimeString,
    }),
  ),
}).annotate({ identifier: "EventRankingEntryResponseDto" });

export type UpdateRankingPointsRequest = typeof UpdateRankingPointsRequest.Type;

export const UpdateRankingPointsRequest = PointAdjustment.annotate({
  identifier: "UpdateRankingPointsDto",
});

type EventTimerResponse = typeof EventTimerResponse.Type;

const EventTimerResponse = Schema.Struct({
  reviewOnly: Schema.optionalKey(Schema.Boolean),
  heroId: Schema.optionalKey(Schema.String),
  windowId: Schema.optionalKey(Schema.NullOr(Schema.String)),
  reviews: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        id: Schema.String,
        minSpawnTime: DateTimeString,
        maxSpawnTime: DateTimeString,
      }),
    ),
  ),
  npcId: FiniteNumber,
  world: Schema.String,
  minSpawnTime: DateTimeString,
  maxSpawnTime: DateTimeString,
  npc: Schema.Struct({
    name: Schema.String,
    icon: Schema.NullOr(Schema.String),
  }),
}).annotate({ identifier: "EventTimerResponseDto" });

type EventHeroStatsResponse = typeof EventHeroStatsResponse.Type;

const EventHeroStatsResponse = Schema.Struct({
  heroId: Schema.String,
  npcId: Schema.NullOr(FiniteNumber),
  npcName: Schema.String,
  npcLvl: Schema.NullOr(FiniteNumber),
  npcProf: Schema.NullOr(Schema.String),
  killCount: FiniteNumber,
}).annotate({ identifier: "EventHeroStatsResponseDto" });

export const EventScoringEvidence = Schema.Struct({
  confirmedFinder: Schema.optionalKey(Schema.NullOr(Schema.Boolean)),
  winningFight: Schema.optionalKey(Schema.NullOr(Schema.Boolean)),
  guardedWithoutFight: Schema.optionalKey(Schema.NullOr(Schema.Boolean)),
  presentAtDetection: Schema.optionalKey(Schema.NullOr(Schema.Boolean)),
});

export const GuardIntervals = Schema.Array(
  Schema.Struct({ from: Schema.Finite, to: Schema.Finite }),
);

export type EventKillDetailResponse = typeof EventKillDetailResponse.Type;

export const EventKillDetailResponse = Schema.Struct({
  kill: Schema.Struct({
    pendingVerification: Schema.optionalKey(Schema.Boolean),
    outcome: Schema.optionalKey(Schema.Literals(["KILL", "EFFORT"])),
    id: Schema.String,
    heroNpcId: Schema.String,
    killedAt: DateTimeString,
    minSpawnTimeAtKill: DateTimeString,
    maxSpawnTimeAtKill: DateTimeString,
    timerCreatedById: Schema.NullOr(FiniteNumber),
    isManualClose: Schema.Boolean,
    respawnDurationSeconds: Schema.NullOr(FiniteNumber),
    windowDurationSeconds: Schema.NullOr(FiniteNumber),
    resolvedAfterMaxSpawnTimeMs: Schema.NullOr(FiniteNumber),
    heroNpc: Schema.Struct({
      ...EventHeroSummary.fields,
      event: Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        world: Schema.String,
      }),
    }),
    timerCreatedBy: Schema.NullOr(MemberSummary),
    points: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        memberId: FiniteNumber,
        points: FiniteNumber,
        basePoints: FiniteNumber,
        countsInRanking: Schema.optionalKey(Schema.Boolean),
        manualAdjustmentPoints: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
        trackingDurationSeconds: Schema.NullOr(FiniteNumber),
        trackingDurationPercentage: Schema.NullOr(FiniteNumber),
        timeOnMapSeconds: FiniteNumber,
        afkPercentage: FiniteNumber,
        wasPresent: Schema.Boolean,
        evidence: Schema.optionalKey(EventScoringEvidence),
        guardIntervals: Schema.optionalKey(GuardIntervals),
        concurrentMaps: Schema.optionalKey(NonNegativeSafeInteger),
        concurrentCharacters: Schema.optionalKey(NonNegativeSafeInteger),
        bonusBreakdown: Schema.optionalKey(JsonValue),
        member: Schema.Struct({
          ...MemberSummary.fields,
          roles: Schema.Array(
            Schema.Struct({
              position: Schema.NullOr(FiniteNumber),
              color: Schema.NullOr(FiniteNumber),
            }),
          ),
        }),
        mapData: Schema.optionalKey(
          Schema.Array(
            Schema.Struct({
              mapId: Schema.String,
              mapName: Schema.String,
              assignedAt: DateTimeString,
              unassignedAt: Schema.NullOr(DateTimeString),
              assignmentDurationSeconds: FiniteNumber,
              presenceTimeSeconds: FiniteNumber,
              afkTimeSeconds: FiniteNumber,
            }),
          ),
        ),
      }),
    ),
  }),
  eventConfig: Schema.Struct({
    firstSpawnPoints: Schema.optionalKey(Schema.NullOr(Schema.Finite)),
    pointsMultiplier: Schema.optionalKey(Schema.NullOr(Schema.Finite)),
    scoringMode: Schema.Literals(EVENT_SCORING_MODES),
    scoringRules: JsonValue,
  }),
}).annotate({ identifier: "KillDetailResponseDto" });

export type UpdateKillPointRequest = typeof UpdateKillPointRequest.Type;

export const UpdateKillPointRequest = PointAdjustment.annotate({
  identifier: "UpdateKillPointDto",
});

type KillTimelineMapResponse = typeof KillTimelineMapResponse.Type;

const KillTimelineMapResponse = Schema.Struct({
  mapId: Schema.String,
  mapName: Schema.String,
  numericMapId: FiniteNumber,
  assignments: Schema.Array(
    Schema.Struct({
      member: MemberSummary,
      assignedAt: DateTimeString,
      unassignedAt: Schema.NullOr(DateTimeString),
    }),
  ),
  gaps: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      gapType: Schema.Literals(["UNASSIGNED", "UNCOVERED"]),
      startedAt: DateTimeString,
      endedAt: Schema.NullOr(DateTimeString),
      durationSeconds: Schema.NullOr(FiniteNumber),
    }),
  ),
}).annotate({ identifier: "KillTimelineMapResponseDto" });

type HeroCoverageGapResponse = typeof HeroCoverageGapResponse.Type;

const HeroCoverageGapResponse = Schema.Struct({
  ...EventCoverageGap.fields,
  map: Schema.Struct({
    mapName: Schema.String,
    mapId: FiniteNumber,
  }),
}).annotate({ identifier: "HeroCoverageGapResponseDto" });

type CoverageGapResponse = typeof CoverageGapResponse.Type;

const CoverageGapResponse = EventCoverageGap.annotate({
  identifier: "CoverageGapResponseDto",
});

export type ActiveCoverageGapResponse = typeof ActiveCoverageGapResponse.Type;

export const ActiveCoverageGapResponse = Schema.NullOr(
  EventCoverageGap,
).annotate({ identifier: "NullableCoverageGapResponseDto" });

export type HeroPresenceStatsResponse = typeof HeroPresenceStatsResponse.Type;

export const HeroPresenceStatsResponse = Schema.Struct({
  totalCoverageSeconds: FiniteNumber,
  totalEventSeconds: FiniteNumber,
  presencePercentage: FiniteNumber,
  memberStats: Schema.Array(
    Schema.Struct({
      member: MemberSummary,
      totalTimeSeconds: FiniteNumber,
      afkTimeSeconds: FiniteNumber,
      afkPercentage: FiniteNumber,
    }),
  ),
}).annotate({ identifier: "HeroPresenceStatsResponseDto" });

export type HeroRespawnConfigResponse = typeof HeroRespawnConfigResponse.Type;

export const HeroRespawnConfigResponse = Schema.Struct({
  hasTimer: Schema.Boolean,
  windowStatus: Schema.Literals(["OPEN", "WAITING", "OVERDUE", "NONE"]),
  minSpawnTime: Schema.NullOr(DateTimeString),
  maxSpawnTime: Schema.NullOr(DateTimeString),
  overdueMs: Schema.NullOr(FiniteNumber),
}).annotate({ identifier: "HeroRespawnConfigResponseDto" });

export type CloseRespawnWindowRequest = typeof CloseRespawnWindowRequest.Type;

export const CloseRespawnWindowRequest = Schema.Struct({
  effortOnly: Schema.optionalKey(Schema.Boolean),
  reason: Schema.optionalKey(NonEmptyString),
  killedAt: Schema.optionalKey(DateTimeString),
  windowId: Schema.optionalKey(NonEmptyString),
  updateSharedTimer: Schema.optionalKey(Schema.Boolean),
  createNewWindow: Schema.optionalKey(Schema.Boolean),
  newMinSpawnTime: Schema.optionalKey(DateTimeString),
  newMaxSpawnTime: Schema.optionalKey(DateTimeString),
})
  .check(
    Schema.makeFilter((data) =>
      !data.createNewWindow ||
      (data.newMinSpawnTime !== undefined &&
        data.newMaxSpawnTime !== undefined &&
        Date.parse(data.newMinSpawnTime) < Date.parse(data.newMaxSpawnTime))
        ? undefined
        : "newMinSpawnTime and newMaxSpawnTime are required when createNewWindow is true",
    ),
  )
  .annotate({ identifier: "CloseRespawnWindowDto" });

export type OpenRespawnWindowRequest = typeof OpenRespawnWindowRequest.Type;

export const OpenRespawnWindowRequest = Schema.Struct({
  additionalHeroIds: Schema.optionalKey(
    Schema.Array(Schema.NonEmptyString).check(Schema.isMaxLength(99)),
  ),
  isFirst: Schema.optionalKey(Schema.Boolean),
  updateSharedTimer: Schema.optionalKey(Schema.Boolean),
  minSpawnTime: SpawnWindowTimestamp,
  maxSpawnTime: SpawnWindowTimestamp,
})
  .check(
    Schema.makeFilter((data) =>
      Date.parse(data.maxSpawnTime) > Date.parse(data.minSpawnTime)
        ? undefined
        : {
            path: ["maxSpawnTime"],
            issue: "maxSpawnTime must not be before minSpawnTime",
          },
    ),
  )
  .annotate({ identifier: "OpenRespawnWindowDto" });

export type PinnedEventResponse = typeof PinnedEventResponse.Type;

export const PinnedEventResponse = Schema.Struct({
  pinnedAt: DateTimeString,
  event: EventSummary,
}).annotate({ identifier: "PinnedEventResponseDto" });

export type EventOrganizationPath = typeof EventOrganizationPath.Type;

export const EventOrganizationPath = Schema.Struct({ guildId: Schema.String });

export type EventListQuery = typeof EventListQuery.Type;

export const EventListQuery = Schema.Struct({
  includeStats: Schema.optionalKey(BooleanQuery),
  world: Schema.optionalKey(WorldParam),
  activeOnly: Schema.optionalKey(
    BooleanQuery.annotate({
      default: true,
      description: "When true or omitted, list only active events.",
    }),
  ),
});

export type EventListResponse = typeof EventListResponse.Type;

export const EventListResponse = Schema.Array(EventListItemResponse);

export type EventPath = typeof EventPath.Type;

export const EventPath = Schema.Struct({
  eventId: Schema.String,
  guildId: Schema.String,
});

export type EventMapPath = typeof EventMapPath.Type;

export const EventMapPath = Schema.Struct({
  eventId: Schema.String,
  mapId: Schema.String,
  guildId: Schema.String,
});

export type UnassignEventMemberQuery = typeof UnassignEventMemberQuery.Type;

export const UnassignEventMemberQuery = Schema.Struct({
  memberId: Schema.optionalKey(MemberIdParam),
});

export type EventHeroPath = typeof EventHeroPath.Type;

export const EventHeroPath = Schema.Struct({
  eventId: Schema.String,
  heroId: Schema.String,
  guildId: Schema.String,
});

export type EventHeroMapPath = typeof EventHeroMapPath.Type;

export const EventHeroMapPath = Schema.Struct({
  eventId: Schema.String,
  heroId: Schema.String,
  mapId: Schema.String,
  guildId: Schema.String,
});

export type EventLocationPath = typeof EventLocationPath.Type;

export const EventLocationPath = Schema.Struct({
  eventId: Schema.String,
  heroId: Schema.String,
  locationId: Schema.String,
  guildId: Schema.String,
});

export type EventKillPath = typeof EventKillPath.Type;

export const EventKillPath = Schema.Struct({
  eventId: Schema.String,
  killId: Schema.String,
  guildId: Schema.String,
});

export type EventRankingResponse = typeof EventRankingResponse.Type;

export const EventRankingResponse = Schema.Array(EventRankingEntryResponse);

export type EventRankingPath = typeof EventRankingPath.Type;

export const EventRankingPath = Schema.Struct({
  eventId: Schema.String,
  rankingId: Schema.String,
  guildId: Schema.String,
});

export type EventTimersResponse = typeof EventTimersResponse.Type;

export const EventTimersResponse = Schema.Array(EventTimerResponse);

export type EventHeroStatsListResponse = typeof EventHeroStatsListResponse.Type;

export const EventHeroStatsListResponse = Schema.Array(EventHeroStatsResponse);

export type EventHeroKillPath = typeof EventHeroKillPath.Type;

export const EventHeroKillPath = Schema.Struct({
  eventId: Schema.String,
  heroId: Schema.String,
  killId: Schema.String,
  guildId: Schema.String,
});

export type EventKillPointPath = typeof EventKillPointPath.Type;

export const EventKillPointPath = Schema.Struct({
  eventId: Schema.String,
  killId: Schema.String,
  killPointId: Schema.String,
  guildId: Schema.String,
});

export type EventKillTimelineResponse = typeof EventKillTimelineResponse.Type;

export const EventKillTimelineResponse = Schema.Array(KillTimelineMapResponse);

export type HeroCoverageGapsResponse = typeof HeroCoverageGapsResponse.Type;

export const HeroCoverageGapsResponse = Schema.Array(HeroCoverageGapResponse);

export type CoverageGapsResponse = typeof CoverageGapsResponse.Type;

export const CoverageGapsResponse = Schema.Array(CoverageGapResponse);

export const EventMapVisitsResponse = Schema.Array(
  Schema.Struct({
    mapId: Schema.String.annotate({
      description: "Event map id, as in `listEventMaps`.",
    }),
    memberId: FiniteNumber,
    memberName: Schema.String,
    at: DateTimeString.annotate({
      description:
        "When the Member was last active on the map. Equals the response time while the Member is still there.",
    }),
  }).annotate({ identifier: "EventMapVisitDto" }),
);

export type PinnedEventsResponse = typeof PinnedEventsResponse.Type;

export const PinnedEventsResponse = Schema.Array(PinnedEventResponse);

export const RecalculationQuery = Schema.Struct({
  ...RankingPeriodQuery.fields,
  heroId: Schema.optionalKey(NonEmptyString),
  preview: Schema.optionalKey(Schema.Literal("true")),
  previewId: Schema.optionalKey(NonEmptyString),
});

export const RecalculationResponse = Schema.Struct({
  success: Schema.Literal(true),
  previewId: Schema.optionalKey(Schema.String),
  changes: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        memberId: FiniteNumber,
        before: FiniteNumber,
        after: FiniteNumber,
      }),
    ),
  ),
});

export const CorrectEventAttendance = Schema.Struct({
  memberId: SafeInteger,
  evidence: Schema.optionalKey(EventScoringEvidence),
  from: Schema.optionalKey(DateTimeString),
  to: Schema.optionalKey(DateTimeString),
  reason: NonEmptyString.check(Schema.isMaxLength(500)),
});
