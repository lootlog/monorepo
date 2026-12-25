import { findKey } from "es-toolkit/object";

export const EVENT_ERRORS = {
  NO_TIMER: {
    code: "EVENT_NO_TIMER",
    message: "Cannot assign members without an active respawn window",
  },
  OVERDUE: {
    code: "EVENT_WINDOW_OVERDUE",
    message: "Cannot assign members after the respawn window is overdue",
  },
  TOO_EARLY: {
    code: "EVENT_ASSIGNMENT_TOO_EARLY",
    message: "Cannot assign members before the assignment window opens",
  },
  MAP_FULL: {
    code: "EVENT_MAP_FULL",
    message: "Map assignment limit reached",
  },
  WINDOW_OVERLAP: {
    code: "EVENT_WINDOW_OVERLAP",
    message: "An active, pending or settled window overlaps this period",
  },
  WINDOW_CLOSED: {
    code: "EVENT_WINDOW_CLOSED",
    message: "Window no longer open",
  },
  SETTLEMENT_TIME: {
    code: "EVENT_SETTLEMENT_TIME_INVALID",
    message: "Invalid settlement time",
  },
  SETTLEMENT_POLICY: {
    code: "EVENT_SETTLEMENT_OUTCOME_DISABLED",
    message: "Manual settlement disabled for this outcome",
  },
} as const;

export type EventError = keyof typeof EVENT_ERRORS;

export const findEventError = (
  code: string | undefined,
): EventError | undefined =>
  findKey(EVENT_ERRORS, (error) => error.code === code);
