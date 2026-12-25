import { getApiErrorStringField } from "@lootlog/client/transport";
import { findEventError, type EventError } from "@lootlog/domain/event-errors";

export const EVENT_ERROR_LABELS = {
  NO_TIMER: "signupNoTimer",
  OVERDUE: "signupOverdue",
  TOO_EARLY: "signupTooEarly",
  MAP_FULL: "mapFull",
  WINDOW_OVERLAP: "windowOverlap",
  WINDOW_CLOSED: "failed",
  SETTLEMENT_TIME: "failed",
  SETTLEMENT_POLICY: "failed",
} as const satisfies Record<EventError, string>;

export const getEventErrorLabel = (cause: unknown) => {
  const error = findEventError(getApiErrorStringField(cause, "code"));

  return error ? EVENT_ERROR_LABELS[error] : "failed";
};
