import { describe, expect, it } from "bun:test";
import {
  evaluateEventScoring,
  EVENT_SCORING_EVIDENCE_FACTORS,
  type EventScoringEvidence,
  type EventScoringRules,
} from "./scoring.js";
import { normalizeEventScoringRules } from "./scoring-normalization.js";

const rules: EventScoringRules = {
  version: 1,
  timezone: "Europe/Warsaw",
  hardCapPoints: 2,
  minTrackingPercentForBonuses: 50,
  rules: [
    {
      id: "base",
      conditions: [
        {
          type: "NUMERIC",
          factor: "trackingDurationPercentage",
          operator: ">=",
          value: 75,
        },
      ],
      action: { type: "SET_BASE", points: 1 },
    },
    {
      id: "night",
      conditions: [
        {
          type: "KILL_TIME_IN_WINDOW",
          from: "22:00",
          to: "03:00",
        },
      ],
      action: { type: "ADD_BONUS", points: 0.5 },
    },
  ],
};

describe("domain scoring", () => {
  it("evaluates the same domain rules for every consumer", () => {
    const result = evaluateEventScoring({
      mode: "ADVANCED",
      rules,
      context: {
        eligible: true,
        trackingDurationPercentage: 80,
        trackingDurationSeconds: 4800,
        assignedMembersCount: 3,
        killTime: new Date("2026-01-15T22:30:00.000Z"),
        respawnStartTime: new Date("2026-01-15T20:30:00.000Z"),
        memberPresentAtKill: true,
        timeOnMapSeconds: 4800,
        afkPercentage: 0,
        wasPresent: true,
      },
    });

    expect(result).toEqual({
      totalPoints: 1.5,
      basePoints: 1,
      bonusPoints: 0.5,
      appliedBonuses: [{ ruleId: "night", ruleName: null, points: 0.5 }],
      appliedRules: [
        {
          ruleId: "base",
          ruleName: null,
          points: 1,
          actionType: "SET_BASE",
        },
        {
          ruleId: "night",
          ruleName: null,
          points: 0.5,
          actionType: "ADD_BONUS",
        },
      ],
    });
  });

  it.each(EVENT_SCORING_EVIDENCE_FACTORS)(
    "never treats unknown %s as a confirmed negative",
    (factor) => {
      const score = (evidence: EventScoringEvidence) =>
        evaluateEventScoring({
          mode: "ADVANCED",
          rules: {
            ...rules,
            rules: [
              {
                id: "positive",
                conditions: [{ type: "BOOLEAN", factor, value: true }],
                action: { type: "SET_BASE", points: 2 },
              },
              {
                id: "negative",
                conditions: [{ type: "BOOLEAN", factor, value: false }],
                action: { type: "ADD_BONUS", points: 1 },
              },
            ],
          },
          context: {
            eligible: true,
            trackingDurationPercentage: 100,
            assignedMembersCount: 1,
            killTime: new Date(1000),
            respawnStartTime: new Date(0),
            memberPresentAtKill: true,
            timeOnMapSeconds: 1,
            afkPercentage: 0,
            wasPresent: true,
            evidence,
          },
        }).totalPoints;

      expect(score({})).toBe(0);
      expect(score({ [factor]: null })).toBe(0);
      expect(score({ [factor]: true })).toBe(2);
      expect(score({ [factor]: false })).toBe(1);
    },
  );

  it("scores stored rules with an unknown time zone in Margonem time", () => {
    const stored = normalizeEventScoringRules({
      ...rules,
      timezone: "Polska",
    });

    expect(
      evaluateEventScoring({
        mode: "ADVANCED",
        rules: stored,
        context: {
          eligible: true,
          trackingDurationPercentage: 80,
          trackingDurationSeconds: 4800,
          assignedMembersCount: 1,
          killTime: new Date("2026-01-15T21:30:00.000Z"),
          respawnStartTime: new Date("2026-01-15T20:30:00.000Z"),
          memberPresentAtKill: true,
          timeOnMapSeconds: 4800,
          afkPercentage: 0,
          wasPresent: true,
        },
      }).totalPoints,
    ).toBe(1.5);
  });

  it("normalizes invalid input to independent default rules", () => {
    const first = normalizeEventScoringRules(null);
    const firstRule = first.rules[0];
    expect(firstRule).toBeDefined();

    if (!firstRule) {
      throw new Error("Expected the default scoring rules to be non-empty");
    }

    firstRule.enabled = false;

    expect(normalizeEventScoringRules(null).rules[0]?.enabled).toBe(true);
  });
});
