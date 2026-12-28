import { describe, expect, it } from "bun:test";
import {
  InvalidRequestError,
  ResourceConflictError,
} from "@lootlog/protocol/http/errors";
import {
  TimersInfrastructureError,
  toTimersDataFailure,
} from "./timer-errors.js";

describe("timer failure classification", () => {
  it("preserves domain reasons and details for the HTTP response", () => {
    const failure = new ResourceConflictError({
      code: "EXISTING_TIMER",
      details: { timerId: "timer-1" },
    });

    expect(toTimersDataFailure(failure)).toMatchObject({
      kind: "conflict",
      body: { code: "EXISTING_TIMER", details: { timerId: "timer-1" } },
    });
    const invalid = new InvalidRequestError({ code: "SPAWN_TIME_IN_PAST" });
    expect(toTimersDataFailure(invalid)).toMatchObject({
      kind: "invalid-request",
      body: { code: "SPAWN_TIME_IN_PAST" },
    });
  });

  it("wraps dependency failures as infrastructure failures", () => {
    expect(
      toTimersDataFailure(new Error("database unavailable")),
    ).toBeInstanceOf(TimersInfrastructureError);
  });
});
