import { findEventError, type EventError } from "@lootlog/domain/event-errors";

export const EVENT_ERROR_KEYS = {
  NO_TIMER: "events.maps.assignmentNoTimer",
  OVERDUE: "events.maps.assignmentOverdue",
  TOO_EARLY: "events.maps.assignmentTooEarly",
  MAP_FULL: "events.maps.mapFull",
  WINDOW_OVERLAP: "events.respawn.overlapError",
  WINDOW_CLOSED: "events.respawn.settlementClosedError",
  SETTLEMENT_TIME: "events.respawn.settlementTimeError",
  SETTLEMENT_POLICY: "events.respawn.settlementPolicyError",
} as const satisfies Record<EventError, string>;

export const getEventErrorKey = <Fallback extends string>(
  message: string | undefined,
  fallback: Fallback,
) => {
  const code = findEventError(message);

  return code ? EVENT_ERROR_KEYS[code] : fallback;
};
