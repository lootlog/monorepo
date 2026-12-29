import { Predicate } from "effect";
import { MARGONEM_TIME_ZONE, isValidTimeZone } from "@lootlog/datetime";
import { GROUP_COUNTINGS, GROUP_SIZE_COMPARISONS } from "./scoring-presence.js";
import {
  DEFAULT_ADVANCED_EVENT_SCORING_RULES,
  EVENT_SCORING_ACTION_TYPES,
  EVENT_SCORING_BOOLEAN_FACTORS,
  EVENT_SCORING_CONDITION_TYPES,
  EVENT_SCORING_MODES,
  EVENT_SCORING_NUMERIC_FACTORS,
  EVENT_SCORING_NUMERIC_OPERATORS,
  scoringNumber,
  type EventScoringAction,
  type EventScoringCondition,
  type EventScoringMode,
  type EventScoringRule,
  type EventScoringRules,
} from "./scoring.js";

const CLOCK_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isOneOf<const Values extends readonly string[]>(
  values: Values,
  value: unknown,
): value is Values[number] {
  return Predicate.isString(value) && values.includes(value);
}

function toClock(value: unknown, fallback: string): string {
  return Predicate.isString(value) && CLOCK_PATTERN.test(value)
    ? value
    : fallback;
}

function parseAction(value: unknown): EventScoringAction | null {
  if (
    !Predicate.isObject(value) ||
    !isOneOf(EVENT_SCORING_ACTION_TYPES, value.type)
  ) {
    return null;
  }

  if (value.type === "ZERO_BASE") {
    return { type: "ZERO_BASE" };
  }

  const points = scoringNumber(value.points, Number.NaN);

  if (!Number.isFinite(points)) {
    return null;
  }

  return {
    type: value.type,
    points: Math.round(points * 100) / 100,
  };
}

function parseCondition(value: unknown): EventScoringCondition | null {
  if (
    !Predicate.isObject(value) ||
    !isOneOf(EVENT_SCORING_CONDITION_TYPES, value.type)
  ) {
    return null;
  }

  if (value.type === "NUMERIC") {
    if (
      !isOneOf(EVENT_SCORING_NUMERIC_FACTORS, value.factor) ||
      !isOneOf(EVENT_SCORING_NUMERIC_OPERATORS, value.operator)
    ) {
      return null;
    }

    const parsedValue = scoringNumber(value.value, Number.NaN);

    return Number.isFinite(parsedValue)
      ? {
          type: "NUMERIC",
          factor: value.factor,
          operator: value.operator,
          value: Math.round(parsedValue * 100) / 100,
        }
      : null;
  }

  if (value.type === "BOOLEAN") {
    if (
      !isOneOf(EVENT_SCORING_BOOLEAN_FACTORS, value.factor) ||
      !Predicate.isBoolean(value.value)
    ) {
      return null;
    }

    return {
      type: "BOOLEAN",
      factor: value.factor,
      value: value.value,
    };
  }

  if (value.type === "KILL_TIME_IN_WINDOW") {
    return {
      type: "KILL_TIME_IN_WINDOW",
      from: toClock(value.from, "00:00"),
      to: toClock(value.to, "23:59"),
    };
  }

  if (value.type === "RESPAWN_JOIN") {
    const toleranceSeconds = scoringNumber(value.toleranceSeconds, Number.NaN);

    return Number.isFinite(toleranceSeconds)
      ? { type: "RESPAWN_JOIN", toleranceSeconds: Math.round(toleranceSeconds) }
      : null;
  }

  if (value.type === "GROUP_SIZE") {
    return parseGroupSizeCondition(value);
  }

  if (!isOneOf(EVENT_SCORING_NUMERIC_OPERATORS, value.operator)) {
    return null;
  }

  const parsedValue = scoringNumber(value.value, Number.NaN, 0, 100);

  return Number.isFinite(parsedValue)
    ? {
        type: "RESPAWN_WINDOW_COVERAGE",
        from: toClock(value.from, "00:00"),
        to: toClock(value.to, "23:59"),
        operator: value.operator,
        value: Math.round(parsedValue * 100) / 100,
      }
    : null;
}

function toPercentage(value: unknown, fallback: number) {
  return Math.round(scoringNumber(value, fallback, 0, 100) * 100) / 100;
}

function parseGroupSizeCondition(value: {
  readonly size?: unknown;
  readonly counting?: unknown;
  readonly minSharePercentage?: unknown;
  readonly minTimePercentage?: unknown;
}): EventScoringCondition | null {
  const size = Predicate.isObject(value.size) ? value.size : null;

  if (
    !size ||
    !isOneOf(GROUP_COUNTINGS, value.counting) ||
    !isOneOf(GROUP_SIZE_COMPARISONS, size.comparison)
  ) {
    return null;
  }

  const sizeValue = Math.round(scoringNumber(size.value, Number.NaN, 1));

  if (!Number.isFinite(sizeValue)) {
    return null;
  }

  return {
    type: "GROUP_SIZE",
    counting: value.counting,
    size: {
      comparison: size.comparison,
      value: sizeValue,
      to: Math.max(sizeValue, Math.round(scoringNumber(size.to, sizeValue, 1))),
    },
    minSharePercentage: toPercentage(value.minSharePercentage, 50),
    minTimePercentage: toPercentage(value.minTimePercentage, 90),
  };
}

function cloneDefaultRules(): EventScoringRules {
  return structuredClone(DEFAULT_ADVANCED_EVENT_SCORING_RULES);
}

export function normalizeEventScoringMode(value: unknown): EventScoringMode {
  return isOneOf(EVENT_SCORING_MODES, value) ? value : "SIMPLE";
}

function parseRule(rule: unknown, index: number): EventScoringRule | null {
  if (!Predicate.isObject(rule)) {
    return null;
  }

  const action = parseAction(rule.action);

  if (!action) {
    return null;
  }

  const conditions = Array.isArray(rule.conditions)
    ? rule.conditions
        .map(parseCondition)
        .filter(
          (condition): condition is EventScoringCondition => condition !== null,
        )
    : [];

  const normalizedRule: EventScoringRule = {
    id:
      Predicate.isString(rule.id) && rule.id.trim()
        ? rule.id.trim()
        : `rule-${index + 1}`,
    enabled: rule.enabled !== false,
    conditions,
    action,
  };

  if (Predicate.isString(rule.name) && rule.name.trim()) {
    normalizedRule.name = rule.name.trim();
  }

  return normalizedRule;
}

export function resolveScoringTimeZone(value: string): string {
  const timeZone = value.trim();

  return isValidTimeZone(timeZone) ? timeZone : MARGONEM_TIME_ZONE;
}

export function normalizeEventScoringRules(value: unknown): EventScoringRules {
  if (!Predicate.isObject(value)) {
    return cloneDefaultRules();
  }

  const normalizedRules = (
    Array.isArray(value.rules) ? value.rules.map(parseRule) : []
  ).filter((rule): rule is EventScoringRule => rule !== null);

  return {
    version: 1,
    timezone: resolveScoringTimeZone(
      Predicate.isString(value.timezone) ? value.timezone : "",
    ),
    hardCapPoints: scoringNumber(
      value.hardCapPoints,
      DEFAULT_ADVANCED_EVENT_SCORING_RULES.hardCapPoints,
    ),
    minTrackingPercentForBonuses: scoringNumber(
      value.minTrackingPercentForBonuses,
      DEFAULT_ADVANCED_EVENT_SCORING_RULES.minTrackingPercentForBonuses,
      0,
      100,
    ),
    rules:
      normalizedRules.length > 0 ? normalizedRules : cloneDefaultRules().rules,
  };
}
