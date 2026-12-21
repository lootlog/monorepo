import type {
  eventHeroNpcTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { roundPoints } from "./event-ranking-policy.js";
import {
  calculateRespawnProgressPercentage,
  DEFAULT_ADVANCED_EVENT_SCORING_RULES,
  evaluateEventScoring,
  type EventScoringAppliedBonus,
  type EventScoringContext,
  type EventScoringMode,
  type EventScoringRules,
} from "@lootlog/domain/scoring";
import {
  normalizeEventScoringMode,
  normalizeEventScoringRules,
} from "@lootlog/domain/scoring-normalization";

type CalculateMemberPointsParams = {
  scoringMode: EventScoringMode;
  scoringRules: EventScoringRules | null;
  eligible: boolean;
  trackingDurationPercentage?: number;
  trackingDurationSeconds?: number;
  assignedMembersCount: number;
  killTime: Date;
  respawnStartTime: Date;
  maxRespawnTime?: Date | null;
  memberLeaveTime?: Date | null;
  memberPresentAtKill: boolean;
  timeOnMapSeconds: number;
  afkPercentage: number;
  wasPresent: boolean;
  concurrentMaps?: number | undefined;
  concurrentCharacters?: number | undefined;
  evidence?: EventScoringContext["evidence"];
  presence?: EventScoringContext["presence"];
};

type CalculatedMemberPoints = {
  totalPoints: number;
  basePoints: number;
  bonusPoints: number;
  appliedBonuses: EventScoringAppliedBonus[];
};

export function calculateMemberPoints(
  params: CalculateMemberPointsParams,
): CalculatedMemberPoints {
  const normalizedRespawnStartTime =
    params.respawnStartTime > params.killTime
      ? params.killTime
      : params.respawnStartTime;

  const respawnProgressPercentage = calculateRespawnProgressPercentage({
    killTime: params.killTime,
    respawnStartTime: normalizedRespawnStartTime,
    maxRespawnTime: params.maxRespawnTime,
  });

  return evaluateEventScoring({
    mode: params.scoringMode,
    rules: params.scoringRules ?? DEFAULT_ADVANCED_EVENT_SCORING_RULES,
    context: {
      eligible: params.eligible,
      trackingDurationPercentage: params.trackingDurationPercentage,
      trackingDurationSeconds: params.trackingDurationSeconds,
      respawnProgressPercentage,
      assignedMembersCount: params.assignedMembersCount,
      killTime: params.killTime,
      respawnStartTime: normalizedRespawnStartTime,
      memberLeaveTime: params.memberLeaveTime,
      memberPresentAtKill: params.memberPresentAtKill,
      timeOnMapSeconds: params.timeOnMapSeconds,
      afkPercentage: params.afkPercentage,
      wasPresent: params.wasPresent,
      concurrentMaps: params.concurrentMaps,
      concurrentCharacters: params.concurrentCharacters,
      evidence: params.evidence,
      presence: params.presence,
    },
  });
}

export function targetRules(
  event: Pick<typeof eventTable.$inferSelect, "scoringMode" | "scoringRules">,
  hero: Pick<
    typeof eventHeroNpcTable.$inferSelect,
    "scoringRules" | "pointsMultiplier" | "firstSpawnPoints"
  >,
) {
  const scoringMode =
    hero.scoringRules !== null
      ? "ADVANCED"
      : normalizeEventScoringMode(event.scoringMode);

  return {
    scoringMode,
    usesTargetRules: hero.scoringRules !== null,
    scoringRules:
      scoringMode === "ADVANCED"
        ? normalizeEventScoringRules(hero.scoringRules ?? event.scoringRules)
        : null,
    multiplier: hero.pointsMultiplier,
    fixed: hero.firstSpawnPoints,
  };
}

export function scoreTarget(
  calculate: typeof calculateMemberPoints,
  rules: ReturnType<typeof targetRules>,
  context: Omit<CalculateMemberPointsParams, "scoringRules" | "scoringMode">,
) {
  if (rules.fixed !== null)
    return {
      basePoints: rules.fixed,
      totalPoints: rules.fixed,
      appliedBonuses: [],
    };

  const result = calculate({
    ...context,
    scoringMode: rules.scoringMode,
    scoringRules: rules.scoringRules,
  });

  return {
    ...result,
    basePoints: roundPoints(result.basePoints * rules.multiplier),
    totalPoints: roundPoints(result.totalPoints * rules.multiplier),
    appliedBonuses: result.appliedBonuses.map((bonus) => ({
      ...bonus,
      points: roundPoints(bonus.points * rules.multiplier),
    })),
  };
}
