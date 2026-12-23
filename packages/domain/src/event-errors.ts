import { findKey } from "es-toolkit/object";

export const EVENT_ERRORS = {
  NO_TIMER: "Cannot assign members without an active respawn window",
  OVERDUE: "Cannot assign members after the respawn window is overdue",
  TOO_EARLY: "Cannot assign members before the assignment window opens",
  MAP_FULL: "Map assignment limit reached",
  WINDOW_OVERLAP: "An active, pending or settled window overlaps this period",
  WINDOW_CLOSED: "Window no longer open",
  SETTLEMENT_TIME: "Invalid settlement time",
  SETTLEMENT_POLICY: "Manual settlement disabled for this outcome",
} as const;

export type EventError = keyof typeof EVENT_ERRORS;

export const findEventError = (
  message: string | null | undefined,
): EventError | undefined =>
  findKey(EVENT_ERRORS, (error) => message?.includes(error) ?? false);
